"""AI endpoints — chat, summary, ingest, alerts, risk assessment."""
import io
import logging
from fastapi import APIRouter, Depends, File, Form, HTTPException, BackgroundTasks, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.database import get_db
from app.models.user import User
from app.models.patient import Patient
from app.models.ai_report import AIReport, ReportTypeEnum
from app.models.alert import Alert, AlertSeverityEnum, AlertTypeEnum
from app.schemas.ai import (
    ChatRequest, ChatResponse,
    IngestRequest, IngestResponse,
    AIReportResponse, AlertResponse,
)
from app.api.deps import get_current_user
from app.api.endpoints.websockets import manager
from app.ai.rag_pipeline import rag_pipeline
from app.core.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
):
    """Conversational AI over a patient's clinical records."""
    response_text = await rag_pipeline.chat_with_medical_records(request.message, request.patient_id)
    return ChatResponse(response=response_text, sources=[], confidence=None)


@router.post("/summary/{patient_id}")
async def generate_summary(
    patient_id: int,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Generate and persist a clinical summary for a patient."""
    # Check patient exists
    res = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = res.scalars().first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    summary = await rag_pipeline.generate_clinical_summary(patient_id)

    # Persist summary back to patient record
    patient.ai_summary = summary
    await db.commit()

    # Persist as an AI report
    report = AIReport(
        patient_id=patient_id,
        report_type=ReportTypeEnum.CLINICAL_SUMMARY,
        title=f"Clinical Summary — {patient.first_name} {patient.last_name}",
        content=summary,
        model_used=(settings.GEMINI_MODEL if rag_pipeline._use_gemini else settings.OLLAMA_MODEL if rag_pipeline._use_ollama else settings.OPENAI_MODEL) if rag_pipeline.is_configured else "mock",
    )
    db.add(report)
    await db.commit()

    return {"summary": summary, "patient_id": patient_id}


@router.post("/ingest", response_model=IngestResponse)
async def ingest_document(
    request: IngestRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Manually ingest a clinical document into the vector store."""
    metadata = {
        "patient_id": request.patient_id,
        "doc_type": request.doc_type,
        "title": request.title,
    }
    result = await rag_pipeline.ingest_clinical_document(request.text, metadata)

    if result.get("status") == "success":
        background_tasks.add_task(
            manager.broadcast,
            f"AI: Document '{request.title}' indexed for Patient {request.patient_id}."
        )

    return IngestResponse(**result)


@router.post("/risk/{patient_id}")
async def assess_risk(
    patient_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Run AI risk assessment for a patient and create an alert if HIGH/CRITICAL."""
    res = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = res.scalars().first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    risk_data = await rag_pipeline.assess_patient_risk(patient_id)

    # Update patient risk fields
    patient.risk_level = risk_data.get("risk_level", "low")
    patient.risk_score = risk_data.get("risk_score", 0.0)
    await db.commit()

    # Auto-create alert for HIGH/CRITICAL risk
    if risk_data.get("risk_level") in ("high", "critical"):
        alert = Alert(
            patient_id=patient_id,
            alert_type=AlertTypeEnum.HIGH_RISK_SCORE,
            severity=AlertSeverityEnum.CRITICAL if risk_data["risk_level"] == "critical" else AlertSeverityEnum.WARNING,
            title=f"High Risk Score — Patient {patient_id}",
            message=f"AI risk score: {risk_data.get('risk_score', 0):.0%}. Factors: {', '.join(risk_data.get('factors', [])[:3])}",
        )
        db.add(alert)
        await db.commit()
        await manager.broadcast(f"ALERT: High risk detected for Patient {patient_id}.")

    return risk_data


@router.post("/upload-report")
async def upload_report(
    patient_id: int = Form(...),
    title: str = Form(...),
    doc_type: str = Form("other"),
    file: UploadFile = File(...),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Upload a PDF/DOCX/TXT medical report, ingest it, and return a progress summary."""
    res = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = res.scalars().first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Read file bytes
    raw = await file.read()
    filename = (file.filename or "").lower()

    # Extract text based on file type
    try:
        if filename.endswith(".pdf") or file.content_type == "application/pdf":
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(raw))
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        elif filename.endswith(".docx") or file.content_type in (
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ):
            from docx import Document
            doc = Document(io.BytesIO(raw))
            text = "\n".join(p.text for p in doc.paragraphs)
        else:
            text = raw.decode("utf-8", errors="ignore")
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not extract text from file: {exc}")

    if not text.strip():
        raise HTTPException(status_code=422, detail="No readable text found in the uploaded file.")

    # Validate that the document is a genuine medical/clinical record
    is_medical = await rag_pipeline.validate_medical_document(text)
    if not is_medical:
        raise HTTPException(
            status_code=422,
            detail=(
                "This does not appear to be a medical document. "
                "Please upload a valid clinical report such as a lab result, "
                "radiology report, discharge summary, prescription, or clinical note."
            ),
        )

    # Ingest into vector store
    metadata = {"patient_id": patient_id, "doc_type": doc_type, "title": title}
    ingest_result = await rag_pipeline.ingest_clinical_document(text, metadata)

    # Generate insights specific to this uploaded document
    insights = await rag_pipeline.analyze_uploaded_document(text)

    # Also refresh the patient-wide clinical summary in the background
    summary = await rag_pipeline.generate_clinical_summary(patient_id)
    patient.ai_summary = summary
    await db.commit()

    # Save document insights as an AI report
    report = AIReport(
        patient_id=patient_id,
        report_type=ReportTypeEnum.CLINICAL_SUMMARY,
        title=f"Document Insights — {title}",
        content=insights,
        model_used=(settings.GEMINI_MODEL if rag_pipeline._use_gemini else settings.OLLAMA_MODEL if rag_pipeline._use_ollama else settings.OPENAI_MODEL) if rag_pipeline.is_configured else "mock",
    )
    db.add(report)
    await db.commit()

    background_tasks.add_task(
        manager.broadcast,
        f"AI: Report '{title}' uploaded and analysed for Patient {patient_id}."
    )

    return {
        "insights": insights,
        "summary": summary,
        "chunk_count": ingest_result.get("chunk_count", 0),
        "status": "success",
        "patient_id": patient_id,
    }


@router.get("/alerts", response_model=list[AlertResponse])
async def get_alerts(
    acknowledged: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all unacknowledged (or acknowledged) alerts."""
    result = await db.execute(
        select(Alert)
        .where(Alert.is_acknowledged == acknowledged)
        .order_by(Alert.created_at.desc())
        .limit(50)
    )
    return result.scalars().all()


@router.post("/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(
    alert_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mark an alert as acknowledged."""
    from datetime import datetime, timezone
    result = await db.execute(select(Alert).where(Alert.id == alert_id))
    alert = result.scalars().first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    alert.is_acknowledged = True
    alert.acknowledged_by_id = current_user.id
    alert.acknowledged_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Alert acknowledged"}


@router.get("/reports/{patient_id}", response_model=list[AIReportResponse])
async def get_patient_reports(
    patient_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all AI reports for a patient."""
    result = await db.execute(
        select(AIReport)
        .where(AIReport.patient_id == patient_id)
        .order_by(AIReport.created_at.desc())
    )
    return result.scalars().all()
