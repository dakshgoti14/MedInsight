"""ClinicalNote — unstructured free-text attached to a patient/encounter."""
import enum
from sqlalchemy import Column, Integer, String, Text, ForeignKey, Enum, Boolean
from app.models.base import TimeStampMixin
from app.core.database import Base


class NoteTypeEnum(str, enum.Enum):
    SOAP = "soap"
    PROGRESS = "progress"
    DISCHARGE = "discharge"
    RADIOLOGY = "radiology"
    LAB_RESULT = "lab_result"
    REFERRAL = "referral"
    PROCEDURE = "procedure"
    OTHER = "other"


class ClinicalNote(TimeStampMixin, Base):
    __tablename__ = "clinical_notes"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    encounter_id = Column(Integer, ForeignKey("encounters.id", ondelete="SET NULL"), nullable=True)
    author_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    note_type = Column(Enum(NoteTypeEnum), default=NoteTypeEnum.PROGRESS, nullable=False)
    title = Column(String(255), nullable=True)
    content = Column(Text, nullable=False)

    # Track whether this note has been indexed in the vector store
    is_indexed = Column(Boolean, default=False, nullable=False)
