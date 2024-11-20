"""ClinicalNote schemas."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.clinical_note import NoteTypeEnum


class ClinicalNoteCreate(BaseModel):
    patient_id: int
    encounter_id: Optional[int] = None
    note_type: NoteTypeEnum = NoteTypeEnum.PROGRESS
    title: Optional[str] = None
    content: str


class ClinicalNoteResponse(ClinicalNoteCreate):
    id: int
    author_id: Optional[int] = None
    is_indexed: bool = False
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
