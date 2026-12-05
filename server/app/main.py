
from fastapi import FastAPI

from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="Backend API for the M-Entry event ticketing platform.",
    version=settings.app_version,
    debug=settings.debug,
)


@app.get("/")
async def root():
    return {
        "message": "Welcome to M-Entry API",
        "status": "running",
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
    }
