"""AuditLog — immutable record of every data-modifying action for compliance."""
from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime
from sqlalchemy.sql import func
from app.core.database import Base


class AuditLog(Base):
    """Never mutate this table — insert only."""
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(100), nullable=False)     # e.g. "CREATE_PATIENT"
    resource_type = Column(String(100), nullable=True)
    resource_id = Column(String(50), nullable=True)
    detail = Column(Text, nullable=True)             # JSON string with extra context
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
