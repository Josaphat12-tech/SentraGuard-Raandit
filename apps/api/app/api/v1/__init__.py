from fastapi import APIRouter

from app.api.v1 import admin, auth, emails, health, integrations, mlops, quarantine, training

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(emails.router)
api_router.include_router(quarantine.router)
api_router.include_router(mlops.router)
api_router.include_router(integrations.router)
api_router.include_router(admin.router)
api_router.include_router(training.router)
