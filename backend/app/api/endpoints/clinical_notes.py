"""Clinical notes endpoints with automatic vector-store indexing."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.database import get_db
from app.models.clinical_note import ClinicalNote
from app.models.user import User
from app.schemas.clinical_note import ClinicalNoteCreate, ClinicalNoteResponse
from app.api.deps import get_current_user
from app.api.endpoints.websockets import manager

router = APIRouter()


async def _index_note(note_id: int, text: str, metadata: dict) -> None:
    """Background task: embed and store the note in ChromaDB."""
    from app.ai.rag_pipeline import rag_pipeline
    from app.core.database import SessionLocal
    from sqlalchemy.future import select as sa_select

    result = await rag_pipeline.ingest_clinical_document(text, metadata)
    if result.get("status") == "success":
        async with SessionLocal() as db:
            res = await db.execute(sa_select(ClinicalNote).where(ClinicalNote.id == note_id))
            note = res.scalars().first()
            if note:
                note.is_indexed = True
                await db.commit()
        patient_id = metadata.get("patient_id", "?")
        await manager.broadcast(
            f"AI Alert: Note '{metadata.get('title')}' indexed for Patient {patient_id}."
        )


@router.post("/", response_model=ClinicalNoteResponse, status_code=status.HTTP_201_CREATED)
async def create_note(
    note_in: ClinicalNoteCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = ClinicalNote(**note_in.model_dump(), author_id=current_user.id)
    db.add(note)
    await db.commit()
    await db.refresh(note)

    # Kick off async indexing without blocking the response
    background_tasks.add_task(
        _index_note,
        note.id,
        note.content,
        {"patient_id": note.patient_id, "note_type": note.note_type.value, "title": note.title},
    )
    return note


@router.get("/patient/{patient_id}", response_model=List[ClinicalNoteResponse])
async def get_patient_notes(
    patient_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ClinicalNote)
        .where(ClinicalNote.patient_id == patient_id)
        .order_by(ClinicalNote.created_at.desc())
    )
    return result.scalars().all()


@router.get("/{note_id}", response_model=ClinicalNoteResponse)
async def get_note(
    note_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(ClinicalNote).where(ClinicalNote.id == note_id))
    note = result.scalars().first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    return note
