"""AI pipeline request / response schemas."""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from app.models.ai_report import ReportTypeEnum


class ChatRequest(BaseModel):
    message: str
    patient_id: int
    conversation_history: List[dict] = []


class ChatResponse(BaseModel):
    response: str
    sources: List[str] = []
    confidence: Optional[float] = None


class IngestRequest(BaseModel):
    text: str
    patient_id: int
    doc_type: str = "clinical_note"
    title: str = "Uploaded Document"


class IngestResponse(BaseModel):
    status: str
    chunk_count: int
    mock: bool = False


class AIReportResponse(BaseModel):
    id: int
    patient_id: int
    report_type: ReportTypeEnum
    title: str
    content: str
    confidence_score: Optional[float] = None
    model_used: Optional[str] = None
    is_reviewed: bool = False
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class ObservationResponse(BaseModel):
    id: int
    patient_id: int
    category: str
    code: str
    display_name: str
    value_numeric: Optional[float] = None
    value_string: Optional[str] = None
    unit: Optional[str] = None
    is_abnormal: Optional[str] = None
    observed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class AlertResponse(BaseModel):
    id: int
    patient_id: Optional[int] = None
    alert_type: str
    severity: str
    title: str
    message: str
    is_acknowledged: bool = False
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
