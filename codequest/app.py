"""CodeQuest — a Duolingo-style game for learning Python & data analytics.

Backend responsibilities:
  * Serve the single-page frontend (static/)
  * Run learner-submitted Python code in a subprocess sandbox   (POST /api/run)
  * Install Python packages on demand (pandas, flask, ...)      (POST /api/install)
  * List installed packages                                     (GET  /api/packages)
  * AI tutor chat, proxied to the Groq API                      (POST /api/chat)

Set GROQ_API_KEY in your environment to enable the AI tutor.
"""

import base64
import csv
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from datetime import timedelta

import requests
from flask import Flask, jsonify, request, send_from_directory, session

app = Flask(__name__, static_folder="static", static_url_path="")
app.secret_key = os.environ.get("SECRET_KEY", "dev-only-insecure-key-change-in-prod")
app.permanent_session_lifetime = timedelta(days=30)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASETS_DIR = os.path.join(BASE_DIR, "datasets")
TITANIC_CSV = os.path.join(DATASETS_DIR, "titanic.csv")
TITANIC_DB = os.path.join(DATASETS_DIR, "titanic.db")
TITANIC_URL = "https://raw.githubusercontent.com/datasciencedojo/datasets/master/titanic.csv"


def ensure_datasets():
    """Make sure titanic.csv and titanic.db exist (download / build if needed)."""
    os.makedirs(DATASETS_DIR, exist_ok=True)

    if not os.path.exists(TITANIC_CSV):
        resp = requests.get(TITANIC_URL, timeout=60)
        resp.raise_for_status()
        with open(TITANIC_CSV, "wb") as f:
            f.write(resp.content)

    if not os.path.exists(TITANIC_DB):
        conn = sqlite3.connect(TITANIC_DB)
        cur = conn.cursor()
        cur.execute("""CREATE TABLE passengers (
            id INTEGER PRIMARY KEY, survived INTEGER, pclass INTEGER, name TEXT,
            sex TEXT, age REAL, sibsp INTEGER, parch INTEGER, ticket TEXT,
            fare REAL, cabin TEXT, embarked TEXT)""")
        cur.execute("CREATE TABLE classes (pclass INTEGER PRIMARY KEY, class_name TEXT)")
        cur.executemany("INSERT INTO classes VALUES (?, ?)",
                        [(1, "First"), (2, "Second"), (3, "Third")])
        with open(TITANIC_CSV, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                cur.execute(
                    "INSERT INTO passengers VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", (
                        int(row["PassengerId"]), int(row["Survived"]), int(row["Pclass"]),
                        row["Name"], row["Sex"],
                        float(row["Age"]) if row["Age"] else None,
                        int(row["SibSp"]), int(row["Parch"]), row["Ticket"],
                        float(row["Fare"]), row["Cabin"] or None, row["Embarked"] or None))
        conn.commit()
        conn.close()

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

RUN_TIMEOUT_SECONDS = 20  # generous: pandas + matplotlib imports can be slow on first run
MAX_OUTPUT_CHARS = 20_000

# Optional shared-passcode gate. If APP_PASSCODE is unset (e.g. local dev),
# the app is open, matching pre-existing behavior. If set (e.g. on a public
# deploy), every /api/* and /mockapi/* route requires an authed session,
# since /api/run and /api/install execute code / install packages on the
# server with no other sandboxing.
APP_PASSCODE = os.environ.get("APP_PASSCODE", "")

# Packages the one-click installer offers. Anything else must be typed in,
# and is validated against PACKAGE_NAME_RE before being passed to pip.
SUGGESTED_PACKAGES = [
    "pandas", "numpy", "matplotlib", "flask", "requests",
    "seaborn", "scikit-learn", "openpyxl", "beautifulsoup4", "plotly",
]
PACKAGE_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")

TUTOR_SYSTEM_PROMPT = """\
You are Py, the friendly AI tutor inside CodeQuest, a gamified app that teaches \
Python and data analytics to complete beginners.

Rules:
- Be warm, encouraging, and concise. Learners are beginners; avoid jargon, or \
explain it in one short sentence when you must use it.
- When the learner is stuck on an exercise, guide them with hints and leading \
questions FIRST. Only reveal the full solution if they explicitly ask for it \
or have clearly tried multiple times.
- Keep answers short (under ~150 words) unless the learner asks for depth.
- Use small code snippets in markdown fences when helpful.
- If asked about pandas/data analysis, prefer idiomatic, modern pandas.
- Stay on the topic of learning Python, data analysis, and programming. \
Politely decline unrelated requests and steer back to learning.
"""


# ---------------------------------------------------------------------------
# Passcode gate
# ---------------------------------------------------------------------------
@app.before_request
def _require_passcode():
    if not APP_PASSCODE:
        return  # gate disabled (no passcode configured)
    if request.path in ("/api/login", "/api/session"):
        return
    if not (request.path.startswith("/api/") or request.path.startswith("/mockapi/")):
        return  # let the page shell + static assets load; JS enforces the gate
    if session.get("authed"):
        return
    return jsonify({"error": "Passcode required."}), 401


@app.route("/api/session")
def api_session():
    return jsonify({"gated": bool(APP_PASSCODE), "authed": bool(session.get("authed"))})


@app.route("/api/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or {}
    if not APP_PASSCODE or data.get("passcode") != APP_PASSCODE:
        return jsonify({"ok": False}), 401
    session.permanent = True
    session["authed"] = True
    return jsonify({"ok": True})


# ---------------------------------------------------------------------------
# Frontend
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


# ---------------------------------------------------------------------------
# Code runner
# ---------------------------------------------------------------------------
@app.route("/api/run", methods=["POST"])
def run_code():
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    stdin_text = data.get("stdin", "")

    if not isinstance(code, str) or not code.strip():
        return jsonify({"ok": False, "stdout": "", "stderr": "No code to run.", "images": []})
    if len(code) > 50_000:
        return jsonify({"ok": False, "stdout": "", "stderr": "Code is too long.", "images": []})

    # Each run gets a private workspace with the practice datasets copied in,
    # so learner code can do pd.read_csv("titanic.csv") or
    # sqlite3.connect("titanic.db") like a real analyst working in a folder.
    workdir = tempfile.mkdtemp(prefix="codequest_")
    for ds in (TITANIC_CSV, TITANIC_DB):
        if os.path.exists(ds):
            shutil.copy(ds, workdir)

    path = os.path.join(workdir, "your_code.py")
    with open(path, "w", encoding="utf-8") as f:
        f.write(code)

    env = dict(os.environ)
    env["MPLBACKEND"] = "Agg"  # headless matplotlib: savefig works, no window pops up
    env["COLUMNS"] = "200"     # wide virtual terminal so pandas prints all columns
    env["LINES"] = "50"        # (otherwise df.head() truncates Name & co. to "...")

    try:
        proc = subprocess.run(
            [sys.executable, "-I", path],  # -I: isolated mode (no user site-packages tricks)
            input=stdin_text,
            capture_output=True,
            text=True,
            timeout=RUN_TIMEOUT_SECONDS,
            cwd=workdir,
            env=env,
        )
        stdout = proc.stdout[:MAX_OUTPUT_CHARS]
        stderr = proc.stderr[:MAX_OUTPUT_CHARS].replace(path, "your_code.py")

        # Any images the code saved (plt.savefig, PIL, ...) get sent to the browser.
        images = []
        for name in sorted(os.listdir(workdir)):
            if name.lower().endswith((".png", ".jpg", ".jpeg")) and len(images) < 6:
                fp = os.path.join(workdir, name)
                if os.path.getsize(fp) <= 3_000_000:
                    with open(fp, "rb") as imgf:
                        images.append({
                            "name": name,
                            "data": base64.b64encode(imgf.read()).decode(),
                        })

        return jsonify({"ok": proc.returncode == 0, "stdout": stdout,
                        "stderr": stderr, "images": images})
    except subprocess.TimeoutExpired:
        return jsonify({
            "ok": False,
            "stdout": "",
            "stderr": f"⏱ Your code took longer than {RUN_TIMEOUT_SECONDS} seconds. "
                      "Check for infinite loops!",
            "images": [],
        })
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


# ---------------------------------------------------------------------------
# Package management
# ---------------------------------------------------------------------------
@app.route("/api/packages", methods=["GET"])
def list_packages():
    proc = subprocess.run(
        [sys.executable, "-m", "pip", "list", "--format=freeze"],
        capture_output=True, text=True, timeout=60,
    )
    installed = {}
    for line in proc.stdout.splitlines():
        if "==" in line:
            name, version = line.split("==", 1)
            installed[name.lower()] = version
    return jsonify({"installed": installed, "suggested": SUGGESTED_PACKAGES})


@app.route("/api/install", methods=["POST"])
def install_package():
    data = request.get_json(silent=True) or {}
    package = (data.get("package") or "").strip()

    if not PACKAGE_NAME_RE.match(package):
        return jsonify({"ok": False, "output": "Invalid package name."}), 400

    try:
        proc = subprocess.run(
            [sys.executable, "-m", "pip", "install", "--no-input", package],
            capture_output=True, text=True, timeout=300,
        )
    except subprocess.TimeoutExpired:
        return jsonify({"ok": False, "output": "Install timed out after 5 minutes."})

    output = (proc.stdout + "\n" + proc.stderr)[-4000:]
    return jsonify({"ok": proc.returncode == 0, "output": output})


# ---------------------------------------------------------------------------
# Mock API — a real HTTP API for the "APIs & JSON" course.
# Learner code (running in the sandbox) calls these endpoints with `requests`,
# so they practice against genuine status codes, headers, auth, and pagination.
# ---------------------------------------------------------------------------
MOCK_API_KEY = "titanic-secret-123"
MOCK_PER_PAGE = 10


def _query_passengers(sql, params=()):
    conn = sqlite3.connect(TITANIC_DB)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.route("/mockapi/hello")
def mock_hello():
    return jsonify({
        "message": "Welcome aboard the Titanic API!",
        "status": "ok",
        "endpoints": ["/mockapi/passengers", "/mockapi/passengers/<id>",
                      "/mockapi/stats", "/mockapi/lookout"],
    })


@app.route("/mockapi/passengers")
def mock_passengers():
    try:
        page = max(1, int(request.args.get("page", 1)))
    except ValueError:
        page = 1
    results = _query_passengers(
        "SELECT id, name, sex, age, pclass, fare, survived FROM passengers "
        "ORDER BY id LIMIT ? OFFSET ?",
        (MOCK_PER_PAGE, (page - 1) * MOCK_PER_PAGE))
    return jsonify({"page": page, "per_page": MOCK_PER_PAGE,
                    "total": 891, "total_pages": 90, "results": results})


@app.route("/mockapi/passengers/<int:pid>")
def mock_passenger(pid):
    rows = _query_passengers(
        "SELECT id, name, sex, age, pclass, fare, survived FROM passengers WHERE id = ?",
        (pid,))
    if not rows:
        return jsonify({"error": "Passenger not found"}), 404
    return jsonify(rows[0])


@app.route("/mockapi/stats")
def mock_stats():
    if request.headers.get("X-API-Key") != MOCK_API_KEY:
        return jsonify({"error": "Missing or invalid API key"}), 401
    return jsonify({"passengers": 891, "survivors": 342, "survival_rate": 0.38})


@app.route("/mockapi/lookout", methods=["POST"])
def mock_lookout():
    data = request.get_json(silent=True) or {}
    message = data.get("message")
    if not message:
        return jsonify({"error": "A 'message' field is required"}), 400
    return jsonify({"status": "logged", "received": message}), 201


# ---------------------------------------------------------------------------
# AI tutor (Groq)
# ---------------------------------------------------------------------------
@app.route("/api/chat", methods=["POST"])
def chat():
    if not GROQ_API_KEY:
        return jsonify({
            "reply": "The AI tutor isn't configured yet. Ask whoever runs this app "
                     "to set the GROQ_API_KEY environment variable (free keys at "
                     "console.groq.com). Meanwhile: read the exercise instructions "
                     "carefully, and try running your code to see the error message — "
                     "it usually tells you exactly what went wrong!",
            "configured": False,
        })

    data = request.get_json(silent=True) or {}
    history = data.get("messages", [])
    context = data.get("context", "")

    # Keep only well-formed recent turns; cap to protect the context window.
    clean = [
        {"role": m["role"], "content": str(m["content"])[:4000]}
        for m in history[-12:]
        if isinstance(m, dict) and m.get("role") in ("user", "assistant") and m.get("content")
    ]

    system = TUTOR_SYSTEM_PROMPT
    if context:
        system += f"\n\nThe learner is currently here in the app:\n{context[:3000]}"

    try:
        resp = requests.post(
            GROQ_URL,
            headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
            json={
                "model": GROQ_MODEL,
                "messages": [{"role": "system", "content": system}] + clean,
                "max_tokens": 700,
                "temperature": 0.6,
            },
            timeout=45,
        )
        resp.raise_for_status()
        reply = resp.json()["choices"][0]["message"]["content"]
        return jsonify({"reply": reply, "configured": True})
    except requests.RequestException as e:
        detail = ""
        if getattr(e, "response", None) is not None:
            detail = f" (HTTP {e.response.status_code})"
        return jsonify({
            "reply": f"Sorry, I couldn't reach the AI service{detail}. "
                     "Please try again in a moment.",
            "configured": True,
        }), 502


ensure_datasets()

if __name__ == "__main__":
    # threaded=True is required: sandbox code calls /mockapi/* on this same
    # server while /api/run is still waiting for it — single-threaded would deadlock.
    # In production (Railway), gunicorn imports `app` directly via the Procfile
    # and this block never runs, so Flask's debug reloader/debugger never ships.
    port = int(os.environ.get("PORT", 5050))
    app.run(host="0.0.0.0", port=port, debug=True, threaded=True)
