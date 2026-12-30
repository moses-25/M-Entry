import os
import subprocess
import sys
import unittest
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parents[1]

CONFIG_ENV_VARS = (
    "APP_NAME",
    "APP_VERSION",
    "DEBUG",
    "ENVIRONMENT",
    "DATABASE_SOURCE",
    "DATABASE_URL",
    "SUPABASE_DATABASE_URL",
    "SECRET_KEY",
    "DB_POOL_SIZE",
    "DB_MAX_OVERFLOW",
    "DB_POOL_TIMEOUT",
    "DB_POOL_RECYCLE",
    "CORS_ORIGINS",
    "CORS_ALLOW_METHODS",
    "CORS_ALLOW_HEADERS",
)

INTEGRATION_SCRIPT = """
import asyncio

from app.core.config import get_settings
from app.db.connectivity import check_database_connectivity
from app.db.engine import dispose_engine


async def main():
    settings = get_settings()
    if settings.database_source != "local":
        print("database_source=not_local")
        await dispose_engine()
        return 2

    try:
        ready = await check_database_connectivity()
    finally:
        await dispose_engine()

    print(
        "database_connectivity=ok"
        if ready
        else "database_connectivity=failed"
    )
    return 0 if ready else 1


raise SystemExit(asyncio.run(main()))
"""


@unittest.skipUnless(
    os.environ.get("RUN_DATABASE_INTEGRATION_TESTS") == "1",
    "Set RUN_DATABASE_INTEGRATION_TESTS=1 to run against local PostgreSQL",
)
class DatabaseIntegrationTests(unittest.TestCase):
    def test_application_engine_executes_select_one_against_local_database(self):
        environment = {
            name: value
            for name, value in os.environ.items()
            if name not in CONFIG_ENV_VARS
        }
        environment["PYTHONPATH"] = str(SERVER_DIR)
        environment["PYTHONDONTWRITEBYTECODE"] = "1"

        result = subprocess.run(
            [sys.executable, "-c", INTEGRATION_SCRIPT],
            cwd=str(SERVER_DIR),
            env=environment,
            capture_output=True,
            text=True,
            timeout=60,
        )

        self.assertEqual(
            result.returncode,
            0,
            msg=(
                "Database integration check failed; "
                f"stdout={result.stdout!r}; stderr={result.stderr!r}"
            ),
        )
        self.assertIn("database_connectivity=ok", result.stdout)


if __name__ == "__main__":
    unittest.main()
