"""Encounter endpoints."""
from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.database import get_db
from app.models.encounter import Encounter
from app.models.user import User
from app.schemas.encounter import EncounterCreate, EncounterUpdate, EncounterResponse
from app.api.deps import get_current_user

router = APIRouter()


@router.post("/", response_model=EncounterResponse, status_code=status.HTTP_201_CREATED)
async def create_encounter(
    encounter_in: EncounterCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = encounter_in.model_dump()
    if data.get("start_time") is None:
        data["start_time"] = datetime.now(timezone.utc)
    enc = Encounter(**data, doctor_id=current_user.id)
    db.add(enc)
    await db.commit()
    await db.refresh(enc)
    return enc


@router.get("/patient/{patient_id}", response_model=List[EncounterResponse])
async def get_patient_encounters(
    patient_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Encounter).where(Encounter.patient_id == patient_id).order_by(Encounter.start_time.desc())
    )
    return result.scalars().all()


@router.get("/{encounter_id}", response_model=EncounterResponse)
async def get_encounter(
    encounter_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Encounter).where(Encounter.id == encounter_id))
    enc = result.scalars().first()
    if not enc:
        raise HTTPException(status_code=404, detail="Encounter not found")
    return enc


@router.patch("/{encounter_id}", response_model=EncounterResponse)
async def update_encounter(
    encounter_id: int,
    enc_in: EncounterUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Encounter).where(Encounter.id == encounter_id))
    enc = result.scalars().first()
    if not enc:
        raise HTTPException(status_code=404, detail="Encounter not found")

    for field, value in enc_in.model_dump(exclude_unset=True).items():
        setattr(enc, field, value)

    await db.commit()
    await db.refresh(enc)
    return enc
