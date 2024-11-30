"""Central API router — mounts all sub-routers under /api/v1."""
from fastapi import APIRouter
from app.api.endpoints import auth, patients, ai, websockets, encounters, clinical_notes, admin

api_router = APIRouter()

api_router.include_router(auth.router,           prefix="/auth",           tags=["Auth"])
api_router.include_router(patients.router,       prefix="/patients",       tags=["Patients"])
api_router.include_router(encounters.router,     prefix="/encounters",     tags=["Encounters"])
api_router.include_router(clinical_notes.router, prefix="/notes",          tags=["Clinical Notes"])
api_router.include_router(ai.router,             prefix="/ai",             tags=["AI"])
api_router.include_router(admin.router,          prefix="/admin",          tags=["Admin"])
api_router.include_router(websockets.router,     prefix="/websockets",     tags=["WebSockets"])
