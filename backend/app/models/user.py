import enum
from sqlalchemy import Column, Integer, String, Boolean, Enum
from app.models.base import TimeStampMixin
from app.core.database import Base

class RoleEnum(str, enum.Enum):
    ADMIN = "admin"
    DOCTOR = "doctor"
    ANALYST = "analyst"

class User(TimeStampMixin, Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    first_name = Column(String)
    last_name = Column(String)
    role = Column(Enum(RoleEnum), default=RoleEnum.DOCTOR, nullable=False)
    is_active = Column(Boolean, default=True)
