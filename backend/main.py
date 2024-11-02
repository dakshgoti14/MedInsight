"""
MedInsight API — application entry point.

Startup sequence:
  1. Configure structured logging
  2. Create all DB tables (SQLite dev / PostgreSQL prod)
  3. Seed a default admin user if the DB is empty
  4. Mount all API routers
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import settings
from app.core.database import init_db, SessionLocal
from app.utils.logger import setup_logging

logger = logging.getLogger(__name__)


# ── Lifespan: startup + shutdown ──────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Async context manager that runs startup/shutdown logic."""
    setup_logging()

    # Import all models so SQLAlchemy metadata is complete before create_all()
    import app.models  # noqa: F401  — registers all ORM classes

    logger.info("Creating database tables…")
    await init_db()

    await _seed_default_admin()

    logger.info("MedInsight API started — env=%s", settings.ENVIRONMENT)
    yield
    logger.info("MedInsight API shutting down.")


async def _seed_default_admin() -> None:
    """Create a default admin account on first run (dev convenience)."""
    from sqlalchemy.future import select
    from app.models.user import User, RoleEnum
    from app.core.security import get_password_hash

    async with SessionLocal() as db:
        result = await db.execute(select(User).limit(1))
        if result.scalars().first() is None:
            admin = User(
                email="admin@medinsight.ai",
                hashed_password=get_password_hash("Admin@123"),
                first_name="System",
                last_name="Admin",
                role=RoleEnum.ADMIN,
                is_active=True,
            )
            db.add(admin)
            await db.commit()
            logger.info("Default admin created → admin@medinsight.ai / Admin@123")


# ── FastAPI application ───────────────────────────────────────────────────────

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Production-grade AI-enabled healthcare intelligence platform",
    version=settings.VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/health", tags=["Health"])
async def health_check():
    """Health check endpoint for Docker / load-balancers."""
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
