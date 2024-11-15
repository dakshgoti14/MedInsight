"""AIReport — persisted output of an AI pipeline run (summary, risk analysis, etc.)."""
import enum
from sqlalchemy import Column, Integer, String, Text, ForeignKey, Enum, Float, Boolean
from app.models.base import TimeStampMixin
from app.core.database import Base


class ReportTypeEnum(str, enum.Enum):
    CLINICAL_SUMMARY = "clinical_summary"
    RISK_ASSESSMENT = "risk_assessment"
    RECOMMENDATION = "recommendation"
    DIFFERENTIAL_DIAGNOSIS = "differential_diagnosis"
    MEDICATION_REVIEW = "medication_review"


class AIReport(TimeStampMixin, Base):
    __tablename__ = "ai_reports"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    encounter_id = Column(Integer, ForeignKey("encounters.id", ondelete="SET NULL"), nullable=True)

    report_type = Column(Enum(ReportTypeEnum), nullable=False)
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)          # Main AI-generated text

    # Confidence / quality metadata
    confidence_score = Column(Float, nullable=True)  # 0.0 – 1.0
    model_used = Column(String(100), nullable=True)  # e.g. "gpt-4o-mini"
    source_note_ids = Column(Text, nullable=True)    # JSON array of note IDs used

    # Clinician review status
    is_reviewed = Column(Boolean, default=False)
    reviewed_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    clinician_feedback = Column(Text, nullable=True)
