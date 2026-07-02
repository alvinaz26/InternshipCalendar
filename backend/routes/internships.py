from fastapi import APIRouter, HTTPException
from database import get_connection
from models import InternshipCreate, InternshipUpdate, InternshipOut

router = APIRouter(prefix="/internships", tags=["internships"])


def row_to_dict(row):
    return dict(row)


@router.get("/", response_model=list[InternshipOut])
def get_all():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM internships").fetchall()
    conn.close()
    return [row_to_dict(r) for r in rows]


@router.get("/{id}", response_model=InternshipOut)
def get_one(id: int):
    conn = get_connection()
    row = conn.execute("SELECT * FROM internships WHERE id = ?", (id,)).fetchone()
    conn.close()
    if row is None:
        raise HTTPException(status_code=404, detail="Internship not found")
    return row_to_dict(row)


@router.post("/", response_model=InternshipOut, status_code=201)
def create(data: InternshipCreate):
    conn = get_connection()
    cursor = conn.execute(
        """
        INSERT INTO internships (company, role, deadline, posting_date, link, status, tags, notes, location, has_update)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (data.company, data.role, data.deadline, data.posting_date,
         data.link, data.status, data.tags, data.notes, data.location, 0)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM internships WHERE id = ?", (cursor.lastrowid,)).fetchone()
    conn.close()
    return row_to_dict(row)


@router.patch("/{id}", response_model=InternshipOut)
def update(id: int, data: InternshipUpdate):
    conn = get_connection()
    row = conn.execute("SELECT * FROM internships WHERE id = ?", (id,)).fetchone()
    if row is None:
        conn.close()
        raise HTTPException(status_code=404, detail="Internship not found")

    current = row_to_dict(row)
    updated = {**current, **{k: v for k, v in data.model_dump().items() if v is not None}}

    conn.execute(
        """
        UPDATE internships
        SET company=?, role=?, deadline=?, posting_date=?, link=?, status=?, tags=?, notes=?, location=?, has_update=?
        WHERE id=?
        """,
        (updated["company"], updated["role"], updated["deadline"], updated["posting_date"],
         updated["link"], updated["status"], updated["tags"], updated["notes"],
         updated.get("location"), updated.get("has_update", 0), id)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM internships WHERE id = ?", (id,)).fetchone()
    conn.close()
    return row_to_dict(row)


@router.delete("/{id}", status_code=204)
def delete(id: int):
    conn = get_connection()
    row = conn.execute("SELECT * FROM internships WHERE id = ?", (id,)).fetchone()
    if row is None:
        conn.close()
        raise HTTPException(status_code=404, detail="Internship not found")
    conn.execute("DELETE FROM internships WHERE id = ?", (id,))
    conn.commit()
    conn.close()
