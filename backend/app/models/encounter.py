"""Encounter domain model — a single clinical visit or interaction."""
import enum
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum
from app.models.base import TimeStampMixin
from app.core.database import Base


class EncounterStatusEnum(str, enum.Enum):
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class EncounterTypeEnum(str, enum.Enum):
    OUTPATIENT = "outpatient"
    INPATIENT = "inpatient"
    EMERGENCY = "emergency"
    TELEHEALTH = "telehealth"
    FOLLOW_UP = "follow_up"


class Encounter(TimeStampMixin, Base):
    __tablename__ = "encounters"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    encounter_type = Column(Enum(EncounterTypeEnum), default=EncounterTypeEnum.OUTPATIENT)
    status = Column(Enum(EncounterStatusEnum), default=EncounterStatusEnum.PLANNED, nullable=False)
    start_time = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime(timezone=True), nullable=True)

    chief_complaint = Column(Text, nullable=True)
    clinical_notes = Column(Text, nullable=True)
    diagnosis_codes = Column(String, nullable=True)   # comma-sep ICD-10 codes
    treatment_plan = Column(Text, nullable=True)
    discharge_summary = Column(Text, nullable=True)
