"""
Internship Update Checker (Option A — no API key required)

What it does:
  1. Checks each internship URL in your database for page changes
  2. Searches DuckDuckGo for new freshman internships
  3. Prints a report — nothing is auto-added, you review first

Run it:   python check_updates.py
Schedule: Use Windows Task Scheduler to run it daily
"""

import sqlite3
import os
import hashlib
import json
import datetime
import time
import requests
from urllib.parse import quote_plus

DB_PATH = os.path.join(os.path.dirname(__file__), "internships.db")
CACHE_PATH = os.path.join(os.path.dirname(__file__), "url_cache.json")

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
}

NEW_INTERNSHIP_QUERIES = [
    "freshman sophomore internship summer 2027 site:linkedin.com OR site:levels.fyi OR site:simplify.jobs",
    "undergraduate first year internship 2027 application open",
    "quant finance internship freshman 2027",
    "SWE internship underclassmen 2027 new",
    "consulting internship freshman 2027 application",
]


# ── URL change detection ────────────────────────────────────────────────────

def load_cache():
    if os.path.exists(CACHE_PATH):
        with open(CACHE_PATH) as f:
            return json.load(f)
    return {}


def save_cache(cache):
    with open(CACHE_PATH, "w") as f:
        json.dump(cache, f, indent=2)


def page_hash(url):
    try:
        r = requests.get(url, headers=HEADERS, timeout=10)
        return hashlib.md5(r.text.encode()).hexdigest()
    except Exception as e:
        return None


def check_existing_urls():
    conn = sqlite3.connect(DB_PATH)
    rows = conn.execute("SELECT id, company, role, link FROM internships WHERE link IS NOT NULL").fetchall()
    conn.close()

    cache = load_cache()
    changed = []
    unreachable = []

    print(f"\n{'='*60}")
    print(f"CHECKING {len(rows)} INTERNSHIP URLS FOR CHANGES")
    print(f"{'='*60}")

    for id_, company, role, url in rows:
        print(f"  Checking {company} — {role[:40]}...", end=" ", flush=True)
        h = page_hash(url)
        if h is None:
            print("⚠️  unreachable")
            unreachable.append((company, role, url))
            time.sleep(0.5)
            continue

        prev = cache.get(url)
        if prev is None:
            cache[url] = h
            print("📌 first visit (saved)")
        elif prev != h:
            cache[url] = h
            print("🔴 CHANGED")
            changed.append((company, role, url))
            # Flag it in the database so the UI shows the red indicator
            flag_conn = sqlite3.connect(DB_PATH)
            flag_conn.execute(
                "UPDATE internships SET has_update = 1 WHERE link = ?", (url,)
            )
            flag_conn.commit()
            flag_conn.close()
        else:
            print("✅ no change")

        time.sleep(0.8)  # be polite to servers

    save_cache(cache)

    print(f"\n{'─'*60}")
    if changed:
        print(f"🔴 {len(changed)} PAGE(S) CHANGED — review these manually:")
        for company, role, url in changed:
            print(f"   • {company} — {role}")
            print(f"     {url}")
    else:
        print("✅ No changes detected on any tracked pages.")

    if unreachable:
        print(f"\n⚠️  {len(unreachable)} URL(S) UNREACHABLE (may be down or blocking bots):")
        for company, role, url in unreachable:
            print(f"   • {company} — {url}")

    return changed


# ── DuckDuckGo new internship search ───────────────────────────────────────

def search_duckduckgo(query):
    try:
        url = f"https://html.duckduckgo.com/html/?q={quote_plus(query)}"
        r = requests.get(url, headers=HEADERS, timeout=10)
        results = []
        # Parse result snippets from the HTML response
        from html.parser import HTMLParser

        class DDGParser(HTMLParser):
            def __init__(self):
                super().__init__()
                self.in_result = False
                self.results = []
                self.current = {}
                self.capture = None

            def handle_starttag(self, tag, attrs):
                attrs = dict(attrs)
                if tag == "a" and attrs.get("class") == "result__a":
                    self.current["url"] = attrs.get("href", "")
                    self.capture = "title"
                elif tag == "a" and "result__snippet" in attrs.get("class", ""):
                    self.capture = "snippet"

            def handle_data(self, data):
                if self.capture:
                    self.current[self.capture] = self.current.get(self.capture, "") + data

            def handle_endtag(self, tag):
                if self.capture and tag == "a":
                    self.capture = None
                    if "title" in self.current:
                        self.results.append(dict(self.current))
                        self.current = {}

        parser = DDGParser()
        parser.feed(r.text)
        return parser.results[:5]
    except Exception:
        return []


def search_for_new_internships():
    conn = sqlite3.connect(DB_PATH)
    existing = set(
        row[0].lower() + row[1].lower()
        for row in conn.execute("SELECT company, role FROM internships").fetchall()
    )
    conn.close()

    print(f"\n{'='*60}")
    print("SEARCHING FOR NEW INTERNSHIPS")
    print(f"{'='*60}")

    all_results = []
    for query in NEW_INTERNSHIP_QUERIES:
        print(f"\n  Query: {query[:60]}...")
        results = search_duckduckgo(query)
        for r in results:
            title = r.get("title", "")
            url = r.get("url", "")
            snippet = r.get("snippet", "")
            all_results.append({"title": title, "url": url, "snippet": snippet})
            print(f"  → {title[:70]}")
        time.sleep(1.5)

    print(f"\n{'─'*60}")
    print(f"POTENTIAL NEW OPPORTUNITIES FOUND ({len(all_results)} results)")
    print("Review these manually and use '+ Add Internship' in the app to add any that look relevant:\n")
    for i, r in enumerate(all_results, 1):
        print(f"  {i}. {r['title']}")
        print(f"     {r['url']}")
        if r.get("snippet"):
            print(f"     {r['snippet'][:120]}")
        print()


# ── Main ───────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print(f"\nInternship Update Checker")
    print(f"Run at: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M')}")

    changed = check_existing_urls()
    search_for_new_internships()

    print(f"\n{'='*60}")
    print("DONE. Use the app to make any updates you find.")
    print(f"{'='*60}\n")
