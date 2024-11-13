"""Observation — a single clinical measurement (vital, lab value, etc.)."""
import enum
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Enum, Text
from app.models.base import TimeStampMixin
from app.core.database import Base


class ObservationCategoryEnum(str, enum.Enum):
    VITAL_SIGN = "vital_sign"
    LAB = "lab"
    IMAGING = "imaging"
    SURVEY = "survey"
    OTHER = "other"


class Observation(TimeStampMixin, Base):
    __tablename__ = "observations"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    encounter_id = Column(Integer, ForeignKey("encounters.id", ondelete="SET NULL"), nullable=True)

    category = Column(Enum(ObservationCategoryEnum), default=ObservationCategoryEnum.VITAL_SIGN)
    code = Column(String(50), nullable=False)        # LOINC or custom code
    display_name = Column(String(255), nullable=False)

    # Value — one of these will be set depending on observation type
    value_numeric = Column(Float, nullable=True)
    value_string = Column(String(255), nullable=True)
    unit = Column(String(50), nullable=True)

    # Reference range for quick out-of-range detection
    ref_range_low = Column(Float, nullable=True)
    ref_range_high = Column(Float, nullable=True)
    is_abnormal = Column(String(10), nullable=True)  # "low" | "high" | "normal"

    observed_at = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)
