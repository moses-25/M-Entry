
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.config import get_settings
from app.db.engine import dispose_engine

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await dispose_engine()


app = FastAPI(
    title=settings.app_name,
    description="Backend API for the M-Entry event ticketing platform.",
    version=settings.app_version,
    debug=settings.debug,
    lifespan=lifespan,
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
