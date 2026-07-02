import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "internships.db")


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS internships (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            company      TEXT NOT NULL,
            role         TEXT NOT NULL,
            deadline     TEXT,
            posting_date TEXT,
            link         TEXT,
            status       TEXT NOT NULL DEFAULT 'saved',
            tags         TEXT,
            notes        TEXT,
            location     TEXT
        )
    """)
    # Add columns if they don't exist (for existing databases)
    for col in ["ALTER TABLE internships ADD COLUMN location TEXT",
                "ALTER TABLE internships ADD COLUMN has_update INTEGER DEFAULT 0"]:
        try:
            conn.execute(col)
        except Exception:
            pass
    conn.commit()
    conn.close()
