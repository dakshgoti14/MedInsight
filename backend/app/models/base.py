"""
Shared base mixin that adds created_at / updated_at to every model.
"""
from sqlalchemy import Column, DateTime
from sqlalchemy.sql import func


class TimeStampMixin:
    """Automatically track creation and last-modification timestamps."""

    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
