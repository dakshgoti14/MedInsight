"""Admin-only endpoints: user management, audit logs, system stats."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func

from app.core.database import get_db
from app.models.user import User, RoleEnum
from app.models.patient import Patient
from app.models.audit_log import AuditLog
from app.models.alert import Alert
from app.schemas.user import UserResponse, UserUpdate, UserCreate
from app.core.security import get_password_hash
from app.api.deps import require_admin

router = APIRouter()


@router.get("/users", response_model=List[UserResponse])
async def list_users(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.post("/users", response_model=UserResponse, status_code=201)
async def create_user(
    user_in: UserCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    existing = await db.execute(select(User).where(User.email == user_in.email))
    if existing.scalars().first():
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        email=user_in.email,
        hashed_password=get_password_hash(user_in.password),
        first_name=user_in.first_name,
        last_name=user_in.last_name,
        role=user_in.role,
        is_active=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    for field, value in user_in.model_dump(exclude_unset=True).items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user)
    return user


@router.get("/audit-logs")
async def get_audit_logs(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(
        select(AuditLog).order_by(AuditLog.created_at.desc()).offset(skip).limit(limit)
    )
    logs = result.scalars().all()
    return [
        {
            "id": l.id, "user_id": l.user_id, "action": l.action,
            "resource_type": l.resource_type, "resource_id": l.resource_id,
            "ip_address": l.ip_address, "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/stats")
async def get_system_stats(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """High-level system metrics for the admin dashboard."""
    from app.core.config import settings as _settings
    patient_count = (await db.execute(select(func.count()).select_from(Patient))).scalar()
    user_count = (await db.execute(select(func.count()).select_from(User))).scalar()
    alert_count = (await db.execute(
        select(func.count()).select_from(Alert).where(Alert.is_acknowledged == False)  # noqa: E712
    )).scalar()

    return {
        "total_patients": patient_count or 0,
        "total_users": user_count or 0,
        "unacknowledged_alerts": alert_count or 0,
        "ai_enabled": bool(_settings.OPENAI_API_KEY),
    }
