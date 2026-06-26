import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "internships.db")

samples = [
    {
        "company": "Google",
        "role": "Software Engineering Intern",
        "deadline": "2025-02-01",
        "posting_date": "2024-09-01",
        "link": "https://careers.google.com",
        "status": "saved",
        "tags": "SWE",
        "notes": ""
    },
    {
        "company": "Jane Street",
        "role": "Software Engineer Intern",
        "deadline": "2024-11-01",
        "posting_date": "2024-08-15",
        "link": "https://janestreet.com/join-us",
        "status": "applied",
        "tags": "quant,SWE",
        "notes": "Completed OA"
    },
    {
        "company": "Citadel",
        "role": "Quantitative Research Intern",
        "deadline": "2024-10-15",
        "posting_date": "2024-08-01",
        "link": "https://citadel.com/careers",
        "status": "applied",
        "tags": "quant",
        "notes": "Waiting on response"
    },
    {
        "company": "Meta",
        "role": "Software Engineering Intern",
        "deadline": "2025-01-15",
        "posting_date": "2024-09-10",
        "link": "https://metacareers.com",
        "status": "saved",
        "tags": "SWE",
        "notes": ""
    },
    {
        "company": "Two Sigma",
        "role": "Quantitative Research Intern",
        "deadline": "2024-12-01",
        "posting_date": "2024-09-05",
        "link": "https://twosigma.com/careers",
        "status": "ignored",
        "tags": "quant",
        "notes": "Not interested in role"
    },
]

conn = sqlite3.connect(DB_PATH)

for s in samples:
    conn.execute(
        """
        INSERT INTO internships (company, role, deadline, posting_date, link, status, tags, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (s["company"], s["role"], s["deadline"], s["posting_date"],
         s["link"], s["status"], s["tags"], s["notes"])
    )

conn.commit()
conn.close()
print("Seeded 5 sample internships.")
