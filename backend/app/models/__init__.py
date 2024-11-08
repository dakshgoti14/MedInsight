"""
Import all models here so SQLAlchemy's metadata is aware of every table
before create_all() is called in the lifespan startup event.
"""
from app.models.base import TimeStampMixin  # noqa: F401
from app.core.database import Base  # noqa: F401
from app.models.user import User  # noqa: F401
from app.models.patient import Patient  # noqa: F401
from app.models.encounter import Encounter  # noqa: F401
from app.models.clinical_note import ClinicalNote  # noqa: F401
from app.models.observation import Observation  # noqa: F401
from app.models.ai_report import AIReport  # noqa: F401
from app.models.alert import Alert  # noqa: F401
from app.models.audit_log import AuditLog  # noqa: F401
