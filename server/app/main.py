
from fastapi import FastAPI

app = FastAPI(
    title="M-Entry API",
    description="Backend API for the M-Entry event ticketing platform.",
    version="0.1.0",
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
