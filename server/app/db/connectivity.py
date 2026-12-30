from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.db.engine import engine

DATABASE_CONNECTIVITY_ERRORS = (SQLAlchemyError, OSError)


async def check_database_connectivity() -> bool:
    try:
        async with engine.connect() as connection:
            result = await connection.execute(text("SELECT 1"))
            return result.scalar_one() == 1
    except DATABASE_CONNECTIVITY_ERRORS:
        return False
