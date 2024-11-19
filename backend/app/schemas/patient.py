"""Patient schemas."""
from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel
from app.models.patient import GenderEnum, RiskLevelEnum


class PatientBase(BaseModel):
    first_name: str
    last_name: str
    date_of_birth: date
    gender: GenderEnum
    phone_number: Optional[str] = None
    address: Optional[str] = None
    email: Optional[str] = None
    blood_type: Optional[str] = None
    allergies: Optional[str] = None
    chronic_conditions: Optional[str] = None
    primary_physician: Optional[str] = None


class PatientCreate(PatientBase):
    pass


class PatientUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone_number: Optional[str] = None
    address: Optional[str] = None
    email: Optional[str] = None
    blood_type: Optional[str] = None
    allergies: Optional[str] = None
    chronic_conditions: Optional[str] = None
    primary_physician: Optional[str] = None


class PatientResponse(PatientBase):
    id: int
    ai_summary: Optional[str] = None
    risk_level: Optional[RiskLevelEnum] = None
    risk_score: Optional[float] = None
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
