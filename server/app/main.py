from contextlib import asynccontextmanager

from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import Settings, get_settings
from app.db.connectivity import check_database_connectivity
from app.db.engine import dispose_engine


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await dispose_engine()


def create_app(settings: Settings | None = None) -> FastAPI:
    app_settings = settings or get_settings()
    app = FastAPI(
        title=app_settings.app_name,
        description="Backend API for the M-Entry event ticketing platform.",
        version=app_settings.app_version,
        debug=app_settings.debug,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_methods=app_settings.cors_allow_methods,
        allow_headers=app_settings.cors_allow_headers,
        allow_credentials=False,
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

    @app.get("/ready")
    async def readiness_check():
        if not await check_database_connectivity():
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={
                    "status": "not_ready",
                    "database": "unavailable",
                },
            )

        return {
            "status": "ready",
            "database": "ok",
        }

    return app


settings = get_settings()
app = create_app(settings)
