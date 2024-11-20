"""Encounter schemas."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel
from app.models.encounter import EncounterStatusEnum, EncounterTypeEnum


class EncounterBase(BaseModel):
    patient_id: int
    encounter_type: EncounterTypeEnum = EncounterTypeEnum.OUTPATIENT
    status: EncounterStatusEnum = EncounterStatusEnum.PLANNED
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    chief_complaint: Optional[str] = None
    clinical_notes: Optional[str] = None
    diagnosis_codes: Optional[str] = None
    treatment_plan: Optional[str] = None


class EncounterCreate(EncounterBase):
    pass


class EncounterUpdate(BaseModel):
    status: Optional[EncounterStatusEnum] = None
    end_time: Optional[datetime] = None
    clinical_notes: Optional[str] = None
    diagnosis_codes: Optional[str] = None
    treatment_plan: Optional[str] = None
    discharge_summary: Optional[str] = None


class EncounterResponse(EncounterBase):
    id: int
    doctor_id: Optional[int] = None
    discharge_summary: Optional[str] = None
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
