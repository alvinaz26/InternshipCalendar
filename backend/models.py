from pydantic import BaseModel
from typing import Optional


class InternshipCreate(BaseModel):
    company: str
    role: str
    deadline: Optional[str] = None
    posting_date: Optional[str] = None
    link: Optional[str] = None
    status: Optional[str] = "saved"
    tags: Optional[str] = None
    notes: Optional[str] = None
    location: Optional[str] = None
    has_update: Optional[int] = 0


class InternshipUpdate(BaseModel):
    company: Optional[str] = None
    role: Optional[str] = None
    deadline: Optional[str] = None
    posting_date: Optional[str] = None
    link: Optional[str] = None
    status: Optional[str] = None
    tags: Optional[str] = None
    notes: Optional[str] = None
    location: Optional[str] = None
    has_update: Optional[int] = None


class InternshipOut(BaseModel):
    id: int
    company: str
    role: str
    deadline: Optional[str]
    posting_date: Optional[str]
    link: Optional[str]
    status: str
    tags: Optional[str]
    notes: Optional[str]
    location: Optional[str]
    has_update: Optional[int]
