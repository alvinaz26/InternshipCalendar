# 🚀 CodeQuest

A Duolingo-style web game that teaches **Python and data analytics** to complete beginners — with real code execution, one-click package installs (pandas, flask, …), and a built-in AI tutor.

## Features

- **🎓 Courses (like Duolingo languages)** — pick your track from the switcher in the top bar: **🐍 Python** (language foundations), **🐼 pandas**, **📊 Data Analytics**, **🗄️ SQL**, and **📈 Data Viz**. Progress is tracked per course.
- **🚢 One real dataset, analyzed deeper every lesson** — the four data courses all work on the real Titanic passenger list (891 passengers). You load it with `pd.read_csv("titanic.csv")`, query it in a real SQLite database (`titanic.db`), clean it, investigate who survived, and chart it. Each lesson builds on what the previous one found. Both files are automatically placed in the code runner's working folder (and rebuilt at server startup if missing).
- **📈 Real charts in the app** — matplotlib charts your code saves with `plt.savefig("chart.png")` render right below your output: bar charts, histograms, scatter plots, and 3D plots.
- **📚 Learn tab** — units of lessons per course, from `print("Hello")` to a full survival investigation. Exercise types: multiple choice, fill-in-the-blank, and *write-real-Python-that-actually-runs*.
- **Game mechanics** — XP, day streaks, hearts, locked lessons that unlock in order, lesson-complete celebrations. Progress is saved in your browser.
- **⚙️ Settings** — choose how many questions you get per lesson (3 / 5 / all), and flip on **Unlock all lessons** to jump to any lesson in any course.
- **🛝 Playground** — a free-form code editor with a real Python runner and a one-click package installer (pandas, numpy, matplotlib, flask, seaborn, scikit-learn, …).
- **🤖 Py, the AI tutor** — a chat assistant (powered by the Groq API) that knows exactly which exercise you're on and sees your current code, so it gives targeted hints instead of spoiling answers.

## Run it

```bash
cd codequest
pip install -r requirements.txt

# Optional but recommended — enables the AI tutor (free key at console.groq.com):
set GROQ_API_KEY=gsk_...        # Windows (cmd)
$env:GROQ_API_KEY = "gsk_..."   # Windows (PowerShell)
export GROQ_API_KEY=gsk_...     # macOS / Linux

python app.py
```

Then open http://127.0.0.1:5050

## Notes

- User code runs in a subprocess with a 10-second timeout and Python's isolated mode (`-I`). This is fine for personal/local use; for public hosting you'd want a proper sandbox (containers, gVisor, etc.).
- The AI tutor uses the `llama-3.3-70b-versatile` model by default; override with the `GROQ_MODEL` env var.
- Progress lives in `localStorage` — clearing browser data resets it.
