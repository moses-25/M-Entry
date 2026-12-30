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

SUPABASE_DATABASE_URL = (
    "postgresql+asyncpg://postgres.project_ref:supabase_password@"
    "aws-0-region.pooler.supabase.com:5432/postgres?ssl=require"
)
SUPABASE_PASSWORD = "supabase_password"

VALID_ENV = {
    "APP_NAME": "M-Entry Startup Test",
    "APP_VERSION": "0.1.0",
    "DEBUG": "false",
    "ENVIRONMENT": "development",
    "DATABASE_URL": "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db",
    "SECRET_KEY": "startup-test-secret-key-0123456789abcdef",
}


def build_subprocess_env(**overrides):
    environment = {
        name: value
        for name, value in os.environ.items()
        if name not in CONFIG_ENV_VARS
    }
    environment.update(VALID_ENV)
    environment.update(overrides)
    environment["PYTHONPATH"] = str(SERVER_DIR)
    return environment


class StartupValidationTests(unittest.TestCase):
    def run_app_import(self, **overrides):
        return subprocess.run(
            [sys.executable, "-c", "import app.main"],
            cwd=str(SERVER_DIR),
            env=build_subprocess_env(**overrides),
            capture_output=True,
            text=True,
            timeout=30,
        )

    @staticmethod
    def combined_output(result):
        return f"{result.stdout}\n{result.stderr}"

    def test_valid_configuration_allows_application_import(self):
        result = self.run_app_import()
        output = self.combined_output(result)

        self.assertEqual(result.returncode, 0, msg=output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)

    def test_supabase_source_allows_startup_without_local_database_url(self):
        result = self.run_app_import(
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL=SUPABASE_DATABASE_URL,
            DATABASE_URL="",
        )
        output = self.combined_output(result)

        self.assertEqual(result.returncode, 0, msg=output)
        self.assertNotIn(SUPABASE_DATABASE_URL, output)
        self.assertNotIn(SUPABASE_PASSWORD, output)

    def test_supabase_source_without_url_prevents_startup(self):
        result = self.run_app_import(DATABASE_SOURCE="supabase")
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SUPABASE_DATABASE_URL", output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)

    def test_empty_supabase_url_prevents_startup(self):
        result = self.run_app_import(
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL="",
        )
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SUPABASE_DATABASE_URL", output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)

    def test_invalid_supabase_url_prevents_startup(self):
        result = self.run_app_import(
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL=(
                "mysql://postgres.project_ref:supabase_password@"
                "aws-0-region.pooler.supabase.com:5432/postgres"
            ),
        )
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SUPABASE_DATABASE_URL", output)
        self.assertIn("scheme", output)
        self.assertNotIn(SUPABASE_PASSWORD, output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)

    def test_render_postgresql_url_allows_startup(self):
        result = self.run_app_import(
            DATABASE_URL=(
                "postgresql://test_user:test_password@render-host:5432/test_db"
                "?sslmode=require"
            ),
        )
        output = self.combined_output(result)

        self.assertEqual(result.returncode, 0, msg=output)
        self.assertNotIn("test_password", output)
        self.assertNotIn("render-host", output)

    def test_production_placeholder_supabase_password_prevents_startup(self):
        placeholder_password = "CHANGE_ME_SUPABASE_DB_PASSWORD"
        placeholder_url = (
            "postgresql+asyncpg://postgres.project_ref:"
            f"{placeholder_password}@"
            "aws-0-region.pooler.supabase.com:5432/postgres?ssl=require"
        )
        result = self.run_app_import(
            ENVIRONMENT="production",
            DEBUG="false",
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL=placeholder_url,
        )
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SUPABASE_DATABASE_URL", output)
        self.assertIn("placeholder", output)
        self.assertNotIn(placeholder_password, output)
        self.assertNotIn(placeholder_url, output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)

    def test_invalid_production_debug_prevents_startup(self):
        result = self.run_app_import(ENVIRONMENT="production", DEBUG="true")
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DEBUG", output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)

    def test_empty_database_url_prevents_startup(self):
        result = self.run_app_import(DATABASE_URL="")
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DATABASE_URL", output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)

    def test_unsupported_environment_prevents_startup(self):
        result = self.run_app_import(ENVIRONMENT="banana")
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("environment", output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)

    def test_placeholder_production_secret_prevents_startup(self):
        placeholder = "CHANGE_ME_TO_A_GENERATED_SECRET_VALUE_123"
        result = self.run_app_import(
            ENVIRONMENT="production", SECRET_KEY=placeholder
        )
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SECRET_KEY", output)
        self.assertNotIn(placeholder, output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)

    def test_uppercase_database_scheme_prevents_startup(self):
        result = self.run_app_import(
            DATABASE_URL=(
                "POSTGRESQL+ASYNCPG://test_user:test_password@"
                "localhost:5432/test_db"
            )
        )
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("scheme", output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)

    def test_empty_database_port_prevents_startup(self):
        result = self.run_app_import(
            DATABASE_URL=(
                "postgresql+asyncpg://test_user:test_password@"
                "localhost:/test_db"
            )
        )
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("empty port", output)
        self.assertNotIn(VALID_ENV["SECRET_KEY"], output)

    def test_whitespace_only_secret_prevents_startup(self):
        result = self.run_app_import(SECRET_KEY="   ")
        output = self.combined_output(result)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SECRET_KEY", output)
        self.assertNotIn(VALID_ENV["DATABASE_URL"], output)


if __name__ == "__main__":
    unittest.main()
