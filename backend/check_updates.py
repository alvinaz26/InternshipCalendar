"""
Internship Update Checker (Option A — no API key required)

What it does:
  1. Fetches all internships from the Railway API
  2. Checks each URL for page changes
  3. Flags changed internships via the Railway API (shows 🚩 on public site)
  4. Searches DuckDuckGo for new freshman internships

Run it:   python check_updates.py
Schedule: Use Windows Task Scheduler to run it daily
"""

import hashlib
import json
import datetime
import time
import requests
from urllib.parse import quote_plus

API = "https://internshipcalendar-production.up.railway.app"
CACHE_PATH = "url_cache.json"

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


# ── Cache ───────────────────────────────────────────────────────────────────

def load_cache():
    try:
        with open(CACHE_PATH) as f:
            return json.load(f)
    except Exception:
        return {}


def save_cache(cache):
    with open(CACHE_PATH, "w") as f:
        json.dump(cache, f, indent=2)


# ── URL change detection ────────────────────────────────────────────────────

def page_hash(url):
    try:
        r = requests.get(url, headers=HEADERS, timeout=10)
        return hashlib.md5(r.text.encode()).hexdigest()
    except Exception:
        return None


def check_existing_urls():
    print(f"\n{'='*60}")
    print("FETCHING INTERNSHIPS FROM RAILWAY API")
    print(f"{'='*60}")

    try:
        r = requests.get(f"{API}/internships/", timeout=15)
        internships = r.json()
        print(f"  Fetched {len(internships)} internships.")
    except Exception as e:
        print(f"  ❌ Could not reach API: {e}")
        return []

    cache = load_cache()
    changed = []
    unreachable = []

    print(f"\n{'='*60}")
    print(f"CHECKING {len(internships)} INTERNSHIP URLS FOR CHANGES")
    print(f"{'='*60}")

    for item in internships:
        id_ = item["id"]
        company = item["company"]
        role = item["role"]
        url = item.get("link")

        if not url:
            continue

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
            # Flag it via the Railway API so the public site shows 🚩
            try:
                requests.patch(
                    f"{API}/internships/{id_}",
                    json={"has_update": 1},
                    timeout=10
                )
            except Exception as e:
                print(f"       ⚠️  Could not flag via API: {e}")
        else:
            print("✅ no change")

        time.sleep(0.8)

    save_cache(cache)

    print(f"\n{'─'*60}")
    if changed:
        print(f"🔴 {len(changed)} PAGE(S) CHANGED — review these on the app:")
        for company, role, url in changed:
            print(f"   • {company} — {role}")
            print(f"     {url}")
    else:
        print("✅ No changes detected on any tracked pages.")

    if unreachable:
        print(f"\n⚠️  {len(unreachable)} URL(S) UNREACHABLE:")
        for company, role, url in unreachable:
            print(f"   • {company} — {url}")

    return changed


# ── DuckDuckGo new internship search ───────────────────────────────────────

def search_duckduckgo(query):
    try:
        url = f"https://html.duckduckgo.com/html/?q={quote_plus(query)}"
        r = requests.get(url, headers=HEADERS, timeout=10)
        from html.parser import HTMLParser

        class DDGParser(HTMLParser):
            def __init__(self):
                super().__init__()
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
    print(f"\n{'='*60}")
    print("SEARCHING FOR NEW INTERNSHIPS")
    print(f"{'='*60}")

    all_results = []
    for query in NEW_INTERNSHIP_QUERIES:
        print(f"\n  Query: {query[:60]}...")
        results = search_duckduckgo(query)
        for r in results:
            all_results.append(r)
            print(f"  → {r.get('title', '')[:70]}")
        time.sleep(1.5)

    print(f"\n{'─'*60}")
    print(f"POTENTIAL NEW OPPORTUNITIES ({len(all_results)} results)")
    print("Review and add any relevant ones via '+ Add Internship' on the app:\n")
    for i, r in enumerate(all_results, 1):
        print(f"  {i}. {r.get('title', '')}")
        print(f"     {r.get('url', '')}")
        if r.get("snippet"):
            print(f"     {r['snippet'][:120]}")
        print()


# ── Main ───────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print(f"\nInternship Update Checker")
    print(f"Run at: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M')}")
    print(f"API:    {API}")

    check_existing_urls()
    search_for_new_internships()

    print(f"\n{'='*60}")
    print(f"DONE. Check https://internship-calendar.vercel.app for 🚩 flags.")
    print(f"{'='*60}\n")
