"""Alert — a clinically significant event requiring attention."""
import enum
from sqlalchemy import Column, Integer, String, Text, ForeignKey, Enum, Boolean, DateTime
from app.models.base import TimeStampMixin
from app.core.database import Base


class AlertSeverityEnum(str, enum.Enum):
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"


class AlertTypeEnum(str, enum.Enum):
    ABNORMAL_LAB = "abnormal_lab"
    DRUG_INTERACTION = "drug_interaction"
    MISSED_MEDICATION = "missed_medication"
    HIGH_RISK_SCORE = "high_risk_score"
    VITAL_SIGN = "vital_sign"
    AI_INSIGHT = "ai_insight"
    SYSTEM = "system"


class Alert(TimeStampMixin, Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=True, index=True)

    alert_type = Column(Enum(AlertTypeEnum), nullable=False)
    severity = Column(Enum(AlertSeverityEnum), default=AlertSeverityEnum.WARNING)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)

    is_acknowledged = Column(Boolean, default=False, nullable=False)
    acknowledged_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    acknowledged_at = Column(DateTime(timezone=True), nullable=True)
