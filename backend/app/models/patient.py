"""Patient domain model."""
import enum
from sqlalchemy import Column, Integer, String, Date, Text, Enum, Float
from app.models.base import TimeStampMixin
from app.core.database import Base


class GenderEnum(str, enum.Enum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"


class RiskLevelEnum(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class Patient(TimeStampMixin, Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=False)
    date_of_birth = Column(Date, nullable=False)
    gender = Column(Enum(GenderEnum), nullable=False)

    # Contact
    phone_number = Column(String, nullable=True)
    address = Column(String, nullable=True)
    email = Column(String, nullable=True)

    # Clinical metadata
    blood_type = Column(String(5), nullable=True)
    allergies = Column(Text, nullable=True)          # comma-separated list
    chronic_conditions = Column(Text, nullable=True)  # comma-separated list
    primary_physician = Column(String, nullable=True)

    # AI-generated fields (updated by RAG pipeline)
    ai_summary = Column(Text, nullable=True)
    risk_level = Column(Enum(RiskLevelEnum), default=RiskLevelEnum.LOW, nullable=True)
    risk_score = Column(Float, nullable=True)        # 0.0 – 1.0
