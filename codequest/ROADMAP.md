# CodeQuest Curriculum Roadmap

Owner-provided topic taxonomy and priorities. New courses/lessons should be built from this list, in tier order. Data courses keep the "one continuous dataset story" format (currently Titanic; more datasets planned).

## Priorities

- **Tier 1 (must master):** Python · Git/GitHub · APIs · JSON · pandas · SQL
- **Tier 2 (become proficient):** Data Analytics · Plotly · Flask · HTML/CSS
- **Tier 3 (differentiate):** AI Integration · End-to-end projects · Deployment · Data storytelling

## Current coverage (✅ = has lessons today)

| Course | Status |
|---|---|
| 🐍 Python | ✅ basics + tuples/sets, comprehensions, try/except, scope, modules (2026-07-07) — missing: input/output, venv (conceptual), all of Intermediate Python |
| 🐼 pandas | ✅ Titanic arc + .loc/.iloc, dtypes/astype, string ops, merge/concat, pivot tables, to_datetime, rolling (2026-07-07) — missing: Excel/JSON load & export, resampling |
| 📊 Data Analytics | ✅ mean/median, spread, cleaning, survival investigation — missing: correlation deep-dive, percentiles, hypothesis testing, KPIs/funnels/cohorts, predictive intro |
| 🗄️ SQL | ✅ SELECT/WHERE/LIMIT, aggregates, GROUP BY, JOIN + INSERT/UPDATE/DELETE, DISTINCT, HAVING, CASE, subqueries, CTEs, window functions (2026-07-07) — missing: LEFT JOIN, LAG/LEAD |
| 📈 Data Viz | ✅ matplotlib (line, bar, hist, scatter, 3D) — Plotly course planned separately |
| 🧠 Intermediate Python | ✅ NEW (2026-07-08): file I/O, with/context managers, csv & json modules, OOP (classes, inheritance, super), lambda/map/filter/zip, generators, Counter, datetime, type hints — missing: logging, os/pathlib deep-dive |
| 🌿 Git & GitHub | ✅ NEW (2026-07-08): repos, add/commit/status, push/pull/clone, README/.gitignore, branches/merge conflicts, PRs (concept-based MCQ/fill — sandbox can't run real git) |
| 🌐 APIs & JSON | ✅ NEW (2026-07-08): JSON parsing/nesting, requests GET, endpoints/query params/pagination, status codes, API keys/headers, POST/bodies — practices against a REAL mock API served by the app at /mockapi/* (key: titanic-secret-123; requires threaded=True in app.run) |

## Planned courses (build in this order)

### Tier 1 gaps
1. ~~**Python — new units**~~ ✅ done 2026-07-07 (tuples/sets, comprehensions, try/except, scope, modules)
2. ~~**🧠 Intermediate Python (new course)**~~ ✅ done 2026-07-08 (remaining: logging, os/pathlib)
3. ~~**🌿 Git & GitHub (new course)**~~ ✅ done 2026-07-08
4. ~~**🌐 APIs & JSON (new course)**~~ ✅ done 2026-07-08 (remaining: PUT/DELETE verbs, rate limiting, bearer tokens)
5. ~~**pandas — new units**~~ ✅ done 2026-07-07 (remaining: Excel/JSON load & export, resampling)
6. ~~**SQL — new units**~~ ✅ done 2026-07-07 (remaining: LEFT JOIN, LAG/LEAD)

### Tier 2
7. **Data Analytics — new units:** variance/percentiles · correlation · confidence intervals & hypothesis testing · business analytics (KPIs, funnels, cohorts, segmentation) · time series analysis · predictive intro (linear regression, classification, clustering via scikit-learn)
8. **📊 Plotly (new course):** line/bar/scatter/hist/box · hover/zoom/legends · layout & themes · multiple traces · heatmaps · maps. (Interactive HTML output — needs runner support for returning Plotly HTML, not just PNG.)
9. **🌶️ Flask (new course):** routes · templates/Jinja · static files · forms · sessions · SQLite · blueprints · error pages
10. **🧱 HTML/CSS (new course):** structure, forms, tables, navbars, cards, flexbox, grid, responsive, Bootstrap. (Needs an HTML-preview exercise type.)

### Tier 3
11. **🤖 AI Integration (new course):** calling LLM APIs, prompts, parsing responses, structured JSON output, summarization, extraction, report generation
12. **🏆 Capstone course:** combine APIs → store in SQL → analyze with pandas → visualize with Plotly → Flask app → README/docs → storytelling. AI-graded open-ended exercises (Groq rubric grading).

## Other planned features
- **More datasets** — let learners pick the dataset flavor (Spotify, NBA, movies, weather) for the data courses; same skills, swapped data + expected values.
- **AI-graded capstones** — open-ended exercises ("find 3 insights") graded by the Groq tutor with a rubric instead of exact-output matching.
