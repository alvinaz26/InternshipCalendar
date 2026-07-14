// ===================== CodeQuest frontend =====================

// ---------- game state (persisted in localStorage) ----------
const DEFAULT_STATE = {
  xp: 0,
  hearts: 5,
  streak: 0,
  lastPlayed: null,     // "YYYY-MM-DD" of last completed lesson
  completed: {},        // lessonId -> true
  activeCourse: "python",
  mistakes: {},           // exerciseKey -> {count, ts} — fuels Practice mode
  achievements: {},       // achievementId -> date earned
  practiceCount: 0,
  settings: {
    questionsPerLesson: 0,  // 0 = all questions, otherwise 3 or 5
    unlockAll: false,       // true = every lesson is jumpable
  },
};

// Give every exercise a stable key + fast lookup (used by Practice mode).
const EX_BY_KEY = {};
for (const course of COURSES)
  for (const unit of course.units)
    for (const lesson of unit.lessons)
      lesson.exercises.forEach((ex, i) => {
        ex._key = lesson.id + "#" + i;
        ex._lessonTitle = lesson.title;
        EX_BY_KEY[ex._key] = ex;
      });

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem("codequest-state");
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
      };
    }
  } catch (e) { /* corrupted state — start fresh */ }
  return { ...DEFAULT_STATE };
}

function saveState() {
  localStorage.setItem("codequest-state", JSON.stringify(state));
  renderStats();
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function bumpStreak() {
  const today = todayStr();
  if (state.lastPlayed === today) return;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  state.streak = state.lastPlayed === yesterday ? state.streak + 1 : 1;
  state.lastPlayed = today;
}

function renderStats() {
  document.getElementById("stat-xp").textContent = state.xp;
  document.getElementById("stat-streak").textContent = state.streak;
  document.getElementById("stat-hearts").textContent = state.hearts;
}

// ---------- achievements ----------
const ACHIEVEMENTS = [
  { id: "first-lesson",  emoji: "🎓", title: "First Steps",     desc: "Complete your first lesson" },
  { id: "flawless",      emoji: "🌟", title: "Flawless",        desc: "Finish a lesson with zero mistakes" },
  { id: "comeback",      emoji: "💪", title: "Comeback Kid",    desc: "Complete a practice session" },
  { id: "first-chart",   emoji: "📈", title: "Chart Topper",    desc: "Pass your first chart exercise" },
  { id: "streak-3",      emoji: "🔥", title: "On a Roll",       desc: "Reach a 3-day streak" },
  { id: "streak-7",      emoji: "🧨", title: "Unstoppable",     desc: "Reach a 7-day streak" },
  { id: "xp-250",        emoji: "⚡", title: "Charged Up",      desc: "Earn 250 total XP" },
  { id: "xp-1000",       emoji: "🚀", title: "To the Moon",     desc: "Earn 1000 total XP" },
  { id: "polyglot",      emoji: "🌍", title: "Polyglot",        desc: "Complete a lesson in every course" },
  { id: "course-python",    emoji: "🐍", title: "Pythonista",      desc: "Complete the Python course" },
  { id: "course-pandas",    emoji: "🐼", title: "pandas Master",   desc: "Complete the pandas course" },
  { id: "course-analytics", emoji: "📊", title: "True Analyst",    desc: "Complete the Data Analytics course" },
  { id: "course-sql",       emoji: "🗄️", title: "SQL Slayer",      desc: "Complete the SQL course" },
  { id: "course-viz",       emoji: "🧊", title: "Viz Wizard",      desc: "Complete the Data Viz course" },
  { id: "course-python2",   emoji: "🧠", title: "Level Two",       desc: "Complete the Intermediate Python course" },
  { id: "course-git",       emoji: "🌿", title: "Merge Master",    desc: "Complete the Git & GitHub course" },
  { id: "course-apis",      emoji: "🌐", title: "API Whisperer",   desc: "Complete the APIs & JSON course" },
];

function award(id) {
  if (state.achievements[id]) return;
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return;
  state.achievements[id] = todayStr();
  saveState();
  showToast(`${a.emoji} Achievement unlocked: ${a.title}!`);
}

// Achievements that can be derived from state — checked after every lesson/practice.
function checkDerivedAchievements() {
  if (Object.keys(state.completed).length >= 1) award("first-lesson");
  if (state.streak >= 3) award("streak-3");
  if (state.streak >= 7) award("streak-7");
  if (state.xp >= 250) award("xp-250");
  if (state.xp >= 1000) award("xp-1000");
  for (const c of COURSES) {
    const p = courseProgress(c);
    if (p.total > 0 && p.done === p.total) award("course-" + c.id);
  }
  const touchedAll = COURSES.every((c) =>
    c.units.some((u) => u.lessons.some((l) => state.completed[l.id])));
  if (touchedAll) award("polyglot");
}

function showToast(text) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("show"), 30);
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 400); }, 4200);
}

function openAchievements() {
  const grid = document.getElementById("achievements-grid");
  grid.innerHTML = "";
  for (const a of ACHIEVEMENTS) {
    const earned = state.achievements[a.id];
    const card = document.createElement("div");
    card.className = "trophy" + (earned ? " earned" : "");
    card.innerHTML = `<div class="trophy-emoji">${a.emoji}</div>
      <b>${a.title}</b><small>${a.desc}</small>
      <span class="trophy-date">${earned ? "Earned " + earned : "Locked"}</span>`;
    grid.appendChild(card);
  }
  document.getElementById("stat-trophies").textContent =
    `${Object.keys(state.achievements).length}/${ACHIEVEMENTS.length}`;
  document.getElementById("modal-achievements").classList.remove("hidden");
}

function closeAchievements() {
  document.getElementById("modal-achievements").classList.add("hidden");
}

// ---------- mistakes & practice mode ----------
function recordMistake(ex) {
  if (!ex._key) return;
  const m = state.mistakes[ex._key] || { count: 0, ts: Date.now() };
  m.count++;
  m.ts = Date.now();
  state.mistakes[ex._key] = m;
  saveState();
}

function mistakeCount() {
  return Object.keys(state.mistakes).filter((k) => EX_BY_KEY[k]).length;
}

function startPractice() {
  const entries = Object.entries(state.mistakes).filter(([k]) => EX_BY_KEY[k]);
  if (!entries.length) return;
  // Weakest (most-missed) first, oldest miss breaking ties.
  entries.sort((a, b) => b[1].count - a[1].count || a[1].ts - b[1].ts);
  const exercises = entries.slice(0, 6).map(([k]) => EX_BY_KEY[k]);
  current = {
    practice: true,
    unit: { title: "Practice" },
    lesson: { id: "practice", title: "Practice your mistakes", xp: 15 },
    exercises,
    index: 0, mistakes: 0, editor: null, selectedOption: null, answered: false,
  };
  setView("view-lesson", "nav-learn");
  renderExercise();
}

// ---------- views ----------
function setView(id, navId) {
  for (const v of document.querySelectorAll(".view")) v.classList.add("hidden");
  document.getElementById(id).classList.remove("hidden");
  for (const b of document.querySelectorAll(".nav-btn")) b.classList.remove("active");
  if (navId) document.getElementById(navId).classList.add("active");
}

function showMap() {
  setView("view-map", "nav-learn");
  renderMap();
}

function showPlayground() {
  setView("view-playground", "nav-playground");
  initPlaygroundEditor();
  refreshPackages();
}

// ---------- courses ----------
function activeCourse() {
  return COURSES.find((c) => c.id === state.activeCourse) || COURSES[0];
}

function courseProgress(course) {
  let total = 0, done = 0;
  for (const unit of course.units)
    for (const lesson of unit.lessons) {
      total++;
      if (state.completed[lesson.id]) done++;
    }
  return { done, total };
}

function renderCourseSwitcher() {
  const course = activeCourse();
  document.getElementById("course-btn-label").textContent = `${course.emoji} ${course.title}`;
  document.getElementById("course-btn").style.borderColor = course.color;

  const menu = document.getElementById("course-menu");
  menu.innerHTML = "";
  for (const c of COURSES) {
    const { done, total } = courseProgress(c);
    const item = document.createElement("button");
    item.className = "course-item" + (c.id === course.id ? " active" : "");
    item.innerHTML = `
      <span class="course-item-emoji">${c.emoji}</span>
      <span class="course-item-info">
        <b>${c.title}</b>
        <small>${done}/${total} lessons</small>
      </span>
      ${c.id === course.id ? '<span class="course-item-check">✓</span>' : ""}`;
    item.onclick = () => switchCourse(c.id);
    menu.appendChild(item);
  }
}

function toggleCourseMenu(event) {
  event.stopPropagation();
  document.getElementById("course-menu").classList.toggle("hidden");
}

document.addEventListener("click", (e) => {
  const menu = document.getElementById("course-menu");
  if (!menu.classList.contains("hidden") && !e.target.closest("#course-switcher")) {
    menu.classList.add("hidden");
  }
});

function switchCourse(courseId) {
  state.activeCourse = courseId;
  saveState();
  document.getElementById("course-menu").classList.add("hidden");
  showMap();
}

// ---------- lesson map ----------
function allLessonsOrdered() {
  const out = [];
  for (const unit of activeCourse().units)
    for (const lesson of unit.lessons) out.push(lesson.id);
  return out;
}

function nextLessonId() {
  for (const id of allLessonsOrdered())
    if (!state.completed[id]) return id;
  return null;
}

function renderMap() {
  renderCourseSwitcher();
  const course = activeCourse();

  const hero = document.getElementById("course-hero");
  const prog = courseProgress(course);
  const nMistakes = mistakeCount();
  hero.innerHTML = `
    <div class="hero-inner" style="border-color:${course.color}">
      <span class="hero-emoji">${course.emoji}</span>
      <div class="hero-text">
        <h1>${course.title}</h1>
        <p>${course.tagline}</p>
        <p class="hero-progress">${prog.done} / ${prog.total} lessons completed${state.settings.unlockAll ? " · 🔓 free jump mode" : ""}</p>
      </div>
      <button class="btn practice-btn" onclick="startPractice()" ${nMistakes ? "" : "disabled"}
        title="${nMistakes ? "Re-try the exercises you got wrong" : "Miss an exercise and it lands here for review"}">
        💪 Practice<span class="practice-count">${nMistakes}</span>
      </button>
    </div>`;

  const container = document.getElementById("map-container");
  const next = nextLessonId();
  container.innerHTML = "";

  for (const unit of course.units) {
    const card = document.createElement("div");
    card.className = "unit-card";

    const banner = document.createElement("div");
    banner.className = "unit-banner";
    banner.style.background = unit.color;
    banner.innerHTML = `<h2>${unit.emoji} ${unit.title}</h2><p>${unit.description}</p>`;
    card.appendChild(banner);

    const lessonsWrap = document.createElement("div");
    lessonsWrap.className = "unit-lessons";

    for (const lesson of unit.lessons) {
      const done = !!state.completed[lesson.id];
      const isNext = lesson.id === next;
      const locked = !state.settings.unlockAll && !done && !isNext;

      const node = document.createElement("div");
      node.className = "lesson-node" + (done ? " done" : isNext ? " next" : locked ? " locked" : " open");
      const nQuestions = questionCountFor(lesson);
      node.innerHTML = `
        <div class="bubble">${done ? "✅" : locked ? "🔒" : isNext ? "⭐" : "🔓"}</div>
        <div class="info">
          <h3>${lesson.title}</h3>
          <p>${nQuestions} question${nQuestions > 1 ? "s" : ""} · ${lesson.xp} XP${done ? " · completed" : ""}</p>
        </div>`;
      if (!locked) node.onclick = () => startLesson(unit, lesson);
      lessonsWrap.appendChild(node);
    }

    card.appendChild(lessonsWrap);
    container.appendChild(card);
  }
}

// ---------- lesson player ----------
let current = null; // { unit, lesson, index, mistakes, editor, selectedOption, answered }

function questionCountFor(lesson) {
  const n = state.settings.questionsPerLesson;
  if (!n || n >= lesson.exercises.length) return lesson.exercises.length;
  return n;
}

// Pick which exercises to serve this run, honoring the questions-per-lesson
// setting. A random subset is chosen but original order is preserved (some
// lessons build step by step).
function pickExercises(lesson) {
  const n = questionCountFor(lesson);
  if (n >= lesson.exercises.length) return lesson.exercises.slice();
  const indices = lesson.exercises.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, n).sort((a, b) => a - b).map((i) => lesson.exercises[i]);
}

function startLesson(unit, lesson) {
  if (state.hearts <= 0) {
    state.hearts = 5; // out of hearts: refill (kind mode) — keeps beginners moving
    saveState();
  }
  current = {
    unit, lesson,
    exercises: pickExercises(lesson),
    index: 0, mistakes: 0, editor: null, selectedOption: null, answered: false,
  };
  setView("view-lesson", "nav-learn");
  renderExercise();
}

function quitLesson() {
  current = null;
  showMap();
}

function currentExercise() {
  return current.exercises[current.index];
}

function renderExercise() {
  const ex = currentExercise();
  const area = document.getElementById("exercise-area");
  const pct = (current.index / current.exercises.length) * 100;
  document.getElementById("lesson-progress").style.width = pct + "%";
  document.getElementById("lesson-hearts").textContent = state.hearts;
  hideFeedback();
  current.selectedOption = null;
  current.answered = false;
  current.editor = null;

  const checkBtn = document.getElementById("btn-check");
  checkBtn.textContent = "Check";
  checkBtn.disabled = false;

  if (ex.type === "mcq") {
    area.innerHTML = `<div class="ex-prompt">${ex.prompt}</div><div class="mcq-options" id="mcq-options"></div>`;
    const wrap = document.getElementById("mcq-options");
    ex.options.forEach((opt, i) => {
      const btn = document.createElement("button");
      btn.className = "mcq-option";
      btn.textContent = opt;
      btn.onclick = () => {
        if (current.answered) return;
        current.selectedOption = i;
        for (const b of wrap.children) b.classList.remove("selected");
        btn.classList.add("selected");
      };
      wrap.appendChild(btn);
    });
  } else if (ex.type === "fill") {
    const codeHtml = escapeHtml(ex.code).replace(
      "___",
      '<input class="fill-input" id="fill-input" autocomplete="off" spellcheck="false">'
    );
    area.innerHTML = `<div class="ex-prompt">${ex.prompt}</div><div class="fill-code">${codeHtml}</div>`;
    const input = document.getElementById("fill-input");
    input.focus();
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); checkAnswer(); }
    });
  } else if (ex.type === "code") {
    area.innerHTML = `
      <div class="ex-prompt">${ex.prompt}</div>
      <div class="code-editor-wrap"><textarea id="ex-editor"></textarea></div>
      <div class="run-row">
        <button class="btn small" onclick="runExerciseCode()">▶ Run code</button>
        <span class="muted small-text" style="margin:0">Run as often as you like, then press Check.</span>
      </div>
      <pre class="code-output" id="ex-output">Your output will appear here.</pre>
      <button class="btn small explain-btn hidden" id="btn-explain-error" onclick="explainLastError()">🤖 Explain this error</button>
      <div class="run-images" id="ex-images"></div>`;
    current.editor = CodeMirror.fromTextArea(document.getElementById("ex-editor"), {
      mode: "python",
      theme: "material-darker",
      lineNumbers: true,
      indentUnit: 4,
      autofocus: true,
    });
    current.editor.setValue(ex.starter || "");
  }
}

// Render any chart images the code produced into the given container.
function renderImages(containerId, images) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wrap.innerHTML = "";
  for (const img of images || []) {
    const el = document.createElement("img");
    el.src = "data:image/png;base64," + img.data;
    el.alt = img.name;
    el.title = img.name;
    wrap.appendChild(el);
  }
}

// Remembers the most recent error so "🤖 Explain this error" can send it to Py.
let lastError = null; // { code, stderr }

function setExplainButton(btnId, code, stderr) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  if (stderr) {
    lastError = { code, stderr };
    btn.classList.remove("hidden");
  } else {
    btn.classList.add("hidden");
  }
}

async function explainLastError() {
  if (!lastError) return;
  const panel = document.getElementById("chat-panel");
  if (panel.classList.contains("hidden")) toggleChat();
  const msg =
    "I ran my code and got this error:\n```\n" + lastError.stderr.slice(-1500) +
    "\n```\nCan you explain what it means in beginner terms and give me a hint " +
    "to fix it? Please don't give the full solution.";
  await deliverChat(msg);
}

async function runExerciseCode() {
  const out = document.getElementById("ex-output");
  out.textContent = "Running…";
  out.classList.remove("error");
  renderImages("ex-images", []);
  const result = await runCode(current.editor.getValue());
  if (result.stderr) {
    out.textContent = (result.stdout ? result.stdout + "\n" : "") + result.stderr;
    out.classList.add("error");
  } else {
    out.textContent = result.stdout ||
      ((result.images || []).length ? "(chart saved — see below!)" : "(no output — did you forget print()?)");
  }
  setExplainButton("btn-explain-error", current.editor.getValue(), result.stderr);
  renderImages("ex-images", result.images);
  return result;
}

async function checkAnswer() {
  const ex = currentExercise();
  const checkBtn = document.getElementById("btn-check");

  // Second press = advance to next exercise
  if (current.answered) { nextExercise(); return; }

  let correct = false;
  let detail = "";

  if (ex.type === "mcq") {
    if (current.selectedOption === null) {
      showFeedback("info", "Pick an answer first!");
      return;
    }
    correct = current.selectedOption === ex.answer;
    const wrap = document.getElementById("mcq-options");
    wrap.children[ex.answer].classList.add("correct");
    if (!correct) wrap.children[current.selectedOption].classList.add("wrong");
    detail = ex.explain || "";
  } else if (ex.type === "fill") {
    const val = document.getElementById("fill-input").value.trim();
    const answers = Array.isArray(ex.answer) ? ex.answer : [ex.answer];
    correct = answers.some((a) => a === val);
    detail = ex.explain || "";
  } else if (ex.type === "code") {
    checkBtn.disabled = true;
    checkBtn.textContent = "Checking…";
    const result = await runExerciseCode();
    checkBtn.disabled = false;
    if (!result.ok && result.stderr) {
      showFeedback("bad", "Your code has an error — read the red message below the editor, it usually names the exact problem. Fix it and try again! (No heart lost for errors.)");
      checkBtn.textContent = "Check";
      return;
    }
    const stdout = (result.stdout || "").trim();
    if (ex.expectedContains) {
      correct = ex.expectedContains.every((s) => stdout.includes(s));
    } else if (ex.expected !== undefined) {
      correct = stdout === ex.expected;
    } else {
      correct = true; // image-only exercise
    }
    // Chart exercises must also actually produce an image file.
    if (ex.expectImage && (result.images || []).length === 0) {
      correct = false;
      detail = 'No chart was produced! Make sure your code ends with plt.savefig("chart.png") — the image will appear below your output.';
    } else if (!correct) {
      detail = ex.expected
        ? `Expected output:\n${ex.expected}\n\nYour output:\n${stdout || "(nothing)"}`
        : "Your output is missing some of the expected values.";
    }
  }

  current.answered = true;
  if (correct) {
    if (ex.expectImage) award("first-chart");
    if (current.practice && ex._key && state.mistakes[ex._key]) {
      delete state.mistakes[ex._key];  // redeemed! it leaves the practice pool
      saveState();
    }
    showFeedback("good", "✅ Correct! " + (ex.type !== "code" && detail ? detail : "Nice work!"));
    checkBtn.textContent = "Continue";
  } else {
    current.mistakes++;
    recordMistake(ex);
    state.hearts = Math.max(0, state.hearts - 1);
    saveState();
    document.getElementById("lesson-hearts").textContent = state.hearts;
    showFeedback("bad", "❌ Not quite. " + detail);
    checkBtn.textContent = "Try again";
    current.answered = false; // let them retry
    if (ex.type === "mcq") {
      // brief pause so they see the highlight, then reset options
      setTimeout(() => {
        const wrap = document.getElementById("mcq-options");
        if (wrap) for (const b of wrap.children) b.classList.remove("correct", "wrong", "selected");
        current.selectedOption = null;
      }, 1600);
    }
  }
}

function nextExercise() {
  current.index++;
  if (current.index >= current.exercises.length) {
    finishLesson();
  } else {
    renderExercise();
  }
}

function finishLesson() {
  document.getElementById("lesson-progress").style.width = "100%";

  if (current.practice) {
    state.xp += 15;
    state.practiceCount = (state.practiceCount || 0) + 1;
    bumpStreak();
    saveState();
    award("comeback");
    checkDerivedAchievements();
    document.getElementById("complete-summary").textContent =
      `+15 XP · ${mistakeCount()} mistake${mistakeCount() === 1 ? "" : "s"} left in your practice pool`;
    document.getElementById("modal-complete").classList.remove("hidden");
    return;
  }

  const lesson = current.lesson;
  const firstTime = !state.completed[lesson.id];
  const earned = firstTime ? lesson.xp : Math.round(lesson.xp / 4);
  state.completed[lesson.id] = true;
  state.xp += earned;
  bumpStreak();
  saveState();
  if (current.mistakes === 0) award("flawless");
  checkDerivedAchievements();

  document.getElementById("complete-summary").textContent =
    `+${earned} XP · ${current.mistakes === 0 ? "Flawless run! 🌟" : current.mistakes + " mistake" + (current.mistakes > 1 ? "s" : "") + " — mistakes are how you learn!"}`;
  document.getElementById("modal-complete").classList.remove("hidden");
}

function closeComplete() {
  document.getElementById("modal-complete").classList.add("hidden");
  current = null;
  showMap();
}

function showHint() {
  const ex = currentExercise();
  showFeedback("info", ex.hint ? "💡 " + ex.hint : "No hint for this one — try asking Py with the 🤖 button!");
}

// Skip: reveal the correct answer and move on. Costs no heart, but the
// exercise lands in the practice pool so it comes back later.
function skipExercise() {
  if (!current || current.answered) return;
  const ex = currentExercise();
  current.mistakes++;
  recordMistake(ex);
  current.answered = true;

  if (ex.type === "mcq") {
    const wrap = document.getElementById("mcq-options");
    if (wrap) wrap.children[ex.answer].classList.add("correct");
    showFeedback("info",
      "⏭️ Skipped — the answer is highlighted: " + ex.options[ex.answer] +
      (ex.explain ? "\n\n" + ex.explain : ""));
  } else if (ex.type === "fill") {
    const ans = Array.isArray(ex.answer) ? ex.answer[0] : ex.answer;
    const input = document.getElementById("fill-input");
    if (input) { input.value = ans; input.disabled = true; }
    showFeedback("info",
      "⏭️ Skipped — the answer is: " + ans +
      (ex.explain ? "\n\n" + ex.explain : ""));
  } else {
    let msg = "⏭️ Skipped.";
    if (ex.hint) msg += "\n\n💡 Solution: " + ex.hint;
    if (ex.expected) msg += "\n\nExpected output:\n" + ex.expected;
    else if (ex.expectedContains) msg += "\n\nThe output should include: " + ex.expectedContains.join(", ");
    if (ex.expectImage) msg += '\n\n(This one also needs a saved chart: plt.savefig("chart.png"))';
    showFeedback("info", msg);
  }

  document.getElementById("btn-check").textContent = "Continue";
}

function showFeedback(kind, text) {
  const fb = document.getElementById("feedback");
  fb.className = "feedback " + kind;
  fb.textContent = text;
  fb.classList.remove("hidden");
}

function hideFeedback() {
  document.getElementById("feedback").classList.add("hidden");
}

// ---------- code runner API ----------
async function runCode(code) {
  try {
    const resp = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    return await resp.json();
  } catch (e) {
    return { ok: false, stdout: "", stderr: "Could not reach the server. Is the app running?" };
  }
}

// ---------- playground ----------
let pgEditor = null;

const PG_STARTER = `# 🛝 Welcome to the Playground!
# Write any Python you like and press Run.
# Install packages on the right, then import them here.
#
# 🚢 The Titanic practice dataset is already in your folder:
#      titanic.csv  (for pandas)   and   titanic.db  (for SQL)
#
# 📈 Any chart you save with plt.savefig("chart.png") appears below the output!

import pandas as pd

df = pd.read_csv("titanic.csv")
print(df.head())

# Try a chart:
# import matplotlib.pyplot as plt
# df["Age"].plot(kind="hist", bins=20, title="Ages aboard the Titanic")
# plt.savefig("chart.png")
`;

function initPlaygroundEditor() {
  if (pgEditor) return;
  pgEditor = CodeMirror.fromTextArea(document.getElementById("pg-editor"), {
    mode: "python",
    theme: "material-darker",
    lineNumbers: true,
    indentUnit: 4,
  });
  pgEditor.setSize(null, 320);
  pgEditor.setValue(localStorage.getItem("codequest-playground") || PG_STARTER);
  pgEditor.on("change", () => {
    localStorage.setItem("codequest-playground", pgEditor.getValue());
  });
}

async function runPlayground() {
  const out = document.getElementById("pg-output");
  out.textContent = "Running…";
  renderImages("pg-images", []);
  const result = await runCode(pgEditor.getValue());
  out.textContent =
    (result.stdout || "") +
    (result.stderr ? (result.stdout ? "\n" : "") + result.stderr : "") ||
    ((result.images || []).length ? "(chart saved — see below!)" : "(no output)");
  setExplainButton("pg-explain-error", pgEditor.getValue(), result.stderr);
  renderImages("pg-images", result.images);
}

async function refreshPackages() {
  const list = document.getElementById("pkg-list");
  try {
    const resp = await fetch("/api/packages");
    const data = await resp.json();
    list.innerHTML = "";
    for (const name of data.suggested) {
      const version = data.installed[name.toLowerCase()];
      const row = document.createElement("div");
      row.className = "pkg-row";
      row.innerHTML = version
        ? `<span class="pkg-name">${name}</span><span class="ok">✓ ${version}</span>`
        : `<span class="pkg-name">${name}</span>`;
      if (!version) {
        const btn = document.createElement("button");
        btn.className = "btn small";
        btn.textContent = "Install";
        btn.onclick = () => installPackage(name, btn);
        row.appendChild(btn);
      }
      list.appendChild(row);
    }
  } catch (e) {
    list.innerHTML = '<p class="muted small-text">Could not load packages.</p>';
  }
}

async function installPackage(name, btn) {
  const log = document.getElementById("pkg-log");
  if (btn) { btn.disabled = true; btn.textContent = "Installing…"; }
  log.classList.remove("hidden");
  log.textContent = `Installing ${name}… (this can take a minute)`;
  try {
    const resp = await fetch("/api/install", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ package: name }),
    });
    const data = await resp.json();
    log.textContent = data.ok
      ? `✅ ${name} installed!\n\n` + data.output
      : `❌ Install failed:\n\n` + data.output;
  } catch (e) {
    log.textContent = "❌ Could not reach the server.";
  }
  refreshPackages();
}

function installCustomPackage() {
  const input = document.getElementById("pkg-input");
  const name = input.value.trim();
  if (!name) return;
  input.value = "";
  installPackage(name, null);
}

// ---------- AI tutor chat ----------
let chatHistory = []; // {role, content}

function toggleChat() {
  const panel = document.getElementById("chat-panel");
  panel.classList.toggle("hidden");
  if (!panel.classList.contains("hidden")) {
    document.getElementById("chat-input").focus();
  }
}

function chatContext() {
  if (current) {
    const ex = currentExercise();
    let ctx = `Lesson: "${current.lesson.title}" (unit: ${current.unit.title}). ` +
              `Exercise type: ${ex.type}. Exercise prompt (HTML stripped): ${stripHtml(ex.prompt)}.`;
    if (ex.type === "code") {
      ctx += `\nExpected output: ${ex.expected || (ex.expectedContains || []).join(", ")}`;
      if (current.editor) ctx += `\nLearner's current code:\n${current.editor.getValue()}`;
    }
    return ctx;
  }
  const pg = document.getElementById("view-playground");
  if (pg && !pg.classList.contains("hidden") && pgEditor) {
    return "The learner is in the free-code Playground. Their current code:\n" + pgEditor.getValue();
  }
  return "The learner is browsing the lesson map.";
}

function askAiAboutExercise() {
  toggleChat();
  const input = document.getElementById("chat-input");
  if (!input.value) {
    input.value = "I'm stuck on this exercise. Can you give me a hint (not the full answer)?";
  }
  input.focus();
}

function addChatMessage(role, text, typing = false) {
  const wrap = document.getElementById("chat-messages");
  const div = document.createElement("div");
  div.className = "chat-msg " + role + (typing ? " typing" : "");
  if (role === "assistant" && !typing) {
    div.innerHTML = renderMarkdownLite(text);
  } else {
    div.textContent = text;
  }
  wrap.appendChild(div);
  wrap.scrollTop = wrap.scrollHeight;
  return div;
}

async function sendChat() {
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  await deliverChat(text);
}

// Sends a message to Py programmatically (used by sendChat and Explain-my-error).
async function deliverChat(text) {
  addChatMessage("user", text);
  chatHistory.push({ role: "user", content: text });

  const typingEl = addChatMessage("assistant", "Py is thinking…", true);

  try {
    const resp = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: chatHistory, context: chatContext() }),
    });
    const data = await resp.json();
    typingEl.remove();
    addChatMessage("assistant", data.reply);
    chatHistory.push({ role: "assistant", content: data.reply });
    if (chatHistory.length > 24) chatHistory = chatHistory.slice(-24);
  } catch (e) {
    typingEl.remove();
    addChatMessage("assistant", "Sorry, I couldn't reach the server. Try again in a moment.");
  }
}

// ---------- settings ----------
function openSettings() {
  syncSettingsUI();
  document.getElementById("modal-settings").classList.remove("hidden");
}

function closeSettings() {
  document.getElementById("modal-settings").classList.add("hidden");
  // Re-render the map so lock states / question counts reflect new settings.
  if (!document.getElementById("view-map").classList.contains("hidden")) renderMap();
}

function syncSettingsUI() {
  const n = state.settings.questionsPerLesson;
  for (const btn of document.querySelectorAll("#seg-questions button")) {
    btn.classList.toggle("active", Number(btn.dataset.value) === n);
  }
  document.getElementById("toggle-unlock").checked = state.settings.unlockAll;
}

function setQuestionCount(n) {
  state.settings.questionsPerLesson = n;
  saveState();
  syncSettingsUI();
}

function setUnlockAll(on) {
  state.settings.unlockAll = on;
  saveState();
  syncSettingsUI();
}

// ---------- helpers ----------
function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function stripHtml(s) {
  const d = document.createElement("div");
  d.innerHTML = s;
  return d.textContent || "";
}

// Tiny markdown renderer for chat: code fences, inline code, bold. Escapes HTML first.
function renderMarkdownLite(text) {
  let safe = escapeHtml(text);
  safe = safe.replace(/```(?:\w+)?\n([\s\S]*?)```/g, (_, code) => `<pre>${code}</pre>`);
  safe = safe.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  safe = safe.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
  return safe;
}

// ---------- boot ----------
renderStats();
showMap();
