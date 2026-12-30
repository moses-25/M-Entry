import os
import tempfile
import traceback
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch

from pydantic import ValidationError

import app.core.config as config
from app.core.config import ConfigurationError, Settings, get_settings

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

VALID_DATABASE_URL = "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db"
DATABASE_PASSWORD = "test_password"
SUPABASE_DATABASE_URL = (
    "postgresql+asyncpg://postgres.project_ref:supabase_password@"
    "aws-0-region.pooler.supabase.com:5432/postgres?ssl=require"
)
SUPABASE_PASSWORD = "supabase_password"
VALID_SECRET_KEY = "unit-test-secret-key-0123456789abcdef"
PRODUCTION_PLACEHOLDER_SECRET = "CHANGE_ME_TO_A_GENERATED_SECRET_VALUE_123"


@contextmanager
def isolated_environment(**overrides):
    saved = {name: os.environ.get(name) for name in CONFIG_ENV_VARS}
    try:
        for name in CONFIG_ENV_VARS:
            os.environ.pop(name, None)
        os.environ.update(overrides)
        yield
    finally:
        for name, value in saved.items():
            if value is None:
                os.environ.pop(name, None)
            else:
                os.environ[name] = value


def write_env_file(directory, values):
    path = Path(directory) / ".env"
    content = "\n".join(f"{name}={value}" for name, value in values.items())
    path.write_text(f"{content}\n", encoding="utf-8")
    return path


def build_settings(**overrides):
    values = {
        "DATABASE_URL": VALID_DATABASE_URL,
        "SECRET_KEY": VALID_SECRET_KEY,
        "ENVIRONMENT": "development",
        "DEBUG": "false",
    }
    values.update(overrides)

    with tempfile.TemporaryDirectory() as directory, isolated_environment():
        env_file = write_env_file(directory, values)
        return Settings(_env_file=env_file)


def build_settings_from_values(values):
    with tempfile.TemporaryDirectory() as directory, isolated_environment():
        env_file = write_env_file(directory, values)
        return Settings(_env_file=env_file)


def build_settings_from_kwargs(**overrides):
    values = {
        "app_name": "M-Entry API",
        "app_version": "0.1.0",
        "debug": "false",
        "environment": "development",
        "database_url": VALID_DATABASE_URL,
        "secret_key": VALID_SECRET_KEY,
    }
    values.update(overrides)

    with isolated_environment():
        return Settings(_env_file=None, **values)


def assert_no_secret_leak(test_case, error, *secrets):
    text = f"{error!r}\n{error}"
    for secret in secrets:
        test_case.assertNotIn(secret, text)
    test_case.assertIsNone(error.__cause__)
    test_case.assertIsNone(error.__context__)


class SettingsLoadingTests(unittest.TestCase):
    def setUp(self):
        get_settings.cache_clear()
        self.addCleanup(get_settings.cache_clear)

    def test_loads_settings_from_temporary_env_file(self):
        values = {
            "APP_NAME": "Temporary API",
            "APP_VERSION": "1.2.3",
            "DEBUG": "true",
            "ENVIRONMENT": "testing",
            "DATABASE_URL": VALID_DATABASE_URL,
            "SECRET_KEY": VALID_SECRET_KEY,
        }

        with tempfile.TemporaryDirectory() as directory, isolated_environment():
            env_file = write_env_file(directory, values)
            settings = Settings(_env_file=env_file)

        self.assertEqual(settings.app_name, "Temporary API")
        self.assertEqual(settings.app_version, "1.2.3")
        self.assertIs(settings.debug, True)
        self.assertEqual(settings.environment, "testing")
        self.assertEqual(settings.database_url.get_secret_value(), VALID_DATABASE_URL)
        self.assertEqual(settings.secret_key.get_secret_value(), VALID_SECRET_KEY)

    def test_environment_variables_override_env_file(self):
        file_values = {
            "APP_NAME": "From File",
            "DEBUG": "true",
            "DATABASE_URL": VALID_DATABASE_URL,
            "SECRET_KEY": VALID_SECRET_KEY,
        }

        with tempfile.TemporaryDirectory() as directory, isolated_environment(
            APP_NAME="From Environment", DEBUG="false"
        ):
            env_file = write_env_file(directory, file_values)
            settings = Settings(_env_file=env_file)

        self.assertEqual(settings.app_name, "From Environment")
        self.assertIs(settings.debug, False)

    def test_defaults_apply_when_optional_settings_are_absent(self):
        with isolated_environment(
            DATABASE_URL=VALID_DATABASE_URL, SECRET_KEY=VALID_SECRET_KEY
        ):
            settings = Settings(_env_file=None)

        self.assertEqual(settings.app_name, "M-Entry API")
        self.assertEqual(settings.app_version, "0.1.0")
        self.assertIs(settings.debug, False)
        self.assertEqual(settings.environment, "development")

    def test_secret_values_are_masked_in_repr_and_serialized_output(self):
        settings = build_settings()

        representation = repr(settings)
        serialized = settings.model_dump_json()

        self.assertNotIn(VALID_SECRET_KEY, representation)
        self.assertNotIn(VALID_DATABASE_URL, representation)
        self.assertNotIn(VALID_SECRET_KEY, serialized)
        self.assertNotIn(VALID_DATABASE_URL, serialized)
        self.assertIn("SecretStr('**********')", representation)
        self.assertIn("**********", serialized)
        self.assertEqual(settings.secret_key.get_secret_value(), VALID_SECRET_KEY)
        self.assertEqual(settings.database_url.get_secret_value(), VALID_DATABASE_URL)

    def test_get_settings_returns_cached_instance(self):
        with patch.object(config, "Settings") as settings_class:
            settings_class.side_effect = [object(), object()]

            first = config.get_settings()
            second = config.get_settings()

            self.assertIs(first, second)
            self.assertEqual(settings_class.call_count, 1)


class DatabaseSourceTests(unittest.TestCase):
    def test_local_source_is_default_and_uses_database_url(self):
        settings = build_settings()

        self.assertEqual(settings.database_source, "local")
        self.assertEqual(settings.database_url.get_secret_value(), VALID_DATABASE_URL)
        self.assertIsNone(settings.supabase_database_url)

    def test_supabase_source_selects_supabase_url(self):
        settings = build_settings(
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL=SUPABASE_DATABASE_URL,
        )

        self.assertEqual(settings.database_source, "supabase")
        self.assertEqual(
            settings.database_url.get_secret_value(), SUPABASE_DATABASE_URL
        )
        self.assertEqual(
            settings.supabase_database_url.get_secret_value(),
            SUPABASE_DATABASE_URL,
        )

    def test_supabase_source_does_not_require_local_database_url(self):
        settings = build_settings_from_values(
            {
                "DATABASE_SOURCE": "supabase",
                "SUPABASE_DATABASE_URL": SUPABASE_DATABASE_URL,
                "SECRET_KEY": VALID_SECRET_KEY,
            }
        )

        self.assertEqual(settings.database_source, "supabase")
        self.assertEqual(
            settings.database_url.get_secret_value(), SUPABASE_DATABASE_URL
        )

    def test_supabase_source_requires_supabase_url(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DATABASE_SOURCE="supabase")

        message = str(raised.exception)
        self.assertIn("SUPABASE_DATABASE_URL", message)
        assert_no_secret_leak(
            self, raised.exception, VALID_DATABASE_URL, DATABASE_PASSWORD
        )

    def test_supabase_source_rejects_empty_supabase_url(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DATABASE_SOURCE="supabase", SUPABASE_DATABASE_URL="")

        message = str(raised.exception)
        self.assertIn("SUPABASE_DATABASE_URL", message)
        self.assertIn("must be set", message)
        assert_no_secret_leak(
            self, raised.exception, VALID_DATABASE_URL, DATABASE_PASSWORD
        )

    def test_supabase_source_rejects_whitespace_only_supabase_url(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(
                database_source="supabase",
                supabase_database_url="   ",
            )

        message = str(raised.exception)
        self.assertIn("SUPABASE_DATABASE_URL must not be empty", message)
        assert_no_secret_leak(
            self, raised.exception, VALID_DATABASE_URL, DATABASE_PASSWORD
        )

    def test_production_rejects_placeholder_supabase_password(self):
        placeholder_password = "CHANGE_ME_SUPABASE_DB_PASSWORD"
        placeholder_url = (
            "postgresql+asyncpg://postgres.project_ref:"
            f"{placeholder_password}@"
            "aws-0-region.pooler.supabase.com:5432/postgres?ssl=require"
        )
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(
                ENVIRONMENT="production",
                DATABASE_SOURCE="supabase",
                SUPABASE_DATABASE_URL=placeholder_url,
            )

        message = str(raised.exception)
        self.assertIn("SUPABASE_DATABASE_URL", message)
        self.assertIn("placeholder", message)
        assert_no_secret_leak(
            self, raised.exception, placeholder_password, placeholder_url
        )

    def test_supabase_source_ignores_invalid_inactive_local_database_url(self):
        settings = build_settings(
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL=SUPABASE_DATABASE_URL,
            DATABASE_URL="not-a-valid-url",
        )

        self.assertEqual(settings.database_source, "supabase")
        self.assertEqual(
            settings.database_url.get_secret_value(), SUPABASE_DATABASE_URL
        )

    def test_supabase_url_uses_existing_database_url_validation(self):
        invalid_url = (
            "mysql://postgres.project_ref:supabase_password@"
            "aws-0-region.pooler.supabase.com:5432/postgres"
        )
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(
                DATABASE_SOURCE="supabase",
                SUPABASE_DATABASE_URL=invalid_url,
            )

        message = str(raised.exception)
        self.assertIn("SUPABASE_DATABASE_URL must use", message)
        self.assertIn("postgresql+asyncpg", message)
        assert_no_secret_leak(self, raised.exception, SUPABASE_PASSWORD)

    def test_supabase_render_url_is_normalized(self):
        render_url = (
            "postgresql://postgres.project_ref:supabase_password@"
            "aws-0-region.pooler.supabase.com:5432/postgres?sslmode=require"
        )
        settings = build_settings(
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL=render_url,
        )

        expected = (
            "postgresql+asyncpg://postgres.project_ref:supabase_password@"
            "aws-0-region.pooler.supabase.com:5432/postgres?ssl=require"
        )
        self.assertEqual(settings.database_url.get_secret_value(), expected)
        self.assertEqual(
            settings.supabase_database_url.get_secret_value(), expected
        )
        self.assertNotIn(SUPABASE_PASSWORD, repr(settings))
        self.assertNotIn(render_url, settings.model_dump_json())

    def test_supabase_secret_is_masked_in_repr_and_serialized_output(self):
        settings = build_settings(
            DATABASE_SOURCE="supabase",
            SUPABASE_DATABASE_URL=SUPABASE_DATABASE_URL,
        )

        representation = repr(settings)
        serialized = settings.model_dump_json()

        self.assertNotIn(SUPABASE_DATABASE_URL, representation)
        self.assertNotIn(SUPABASE_DATABASE_URL, serialized)
        self.assertNotIn(SUPABASE_PASSWORD, representation)
        self.assertNotIn(SUPABASE_PASSWORD, serialized)

    def test_database_source_is_case_insensitive(self):
        settings = build_settings(
            DATABASE_SOURCE="SUPABASE",
            SUPABASE_DATABASE_URL=SUPABASE_DATABASE_URL,
        )

        self.assertEqual(settings.database_source, "supabase")

    def test_unsupported_database_source_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DATABASE_SOURCE="postgres")

        message = str(raised.exception)
        self.assertIn("database_source", message)
        assert_no_secret_leak(
            self, raised.exception, VALID_DATABASE_URL, DATABASE_PASSWORD
        )


class DatabasePoolSettingsTests(unittest.TestCase):
    def test_pool_defaults_are_applied(self):
        settings = build_settings()

        self.assertEqual(settings.db_pool_size, 5)
        self.assertEqual(settings.db_max_overflow, 10)
        self.assertEqual(settings.db_pool_timeout, 30.0)
        self.assertEqual(settings.db_pool_recycle, 1800)

    def test_pool_values_are_loaded_from_environment(self):
        settings = build_settings(
            DB_POOL_SIZE="8",
            DB_MAX_OVERFLOW="0",
            DB_POOL_TIMEOUT="12.5",
            DB_POOL_RECYCLE="900",
        )

        self.assertEqual(settings.db_pool_size, 8)
        self.assertEqual(settings.db_max_overflow, 0)
        self.assertEqual(settings.db_pool_timeout, 12.5)
        self.assertEqual(settings.db_pool_recycle, 900)

    def test_pool_size_must_be_positive(self):
        for value in ("0", "-1"):
            with self.subTest(value=value):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings(DB_POOL_SIZE=value)
                self.assertIn("db_pool_size", str(raised.exception))

    def test_pool_size_must_be_an_integer(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DB_POOL_SIZE="2.5")

        self.assertIn("db_pool_size", str(raised.exception))

    def test_max_overflow_must_be_non_negative(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DB_MAX_OVERFLOW="-1")

        self.assertIn("db_max_overflow", str(raised.exception))

    def test_pool_timeout_must_be_positive_and_finite(self):
        for value in ("0", "-1", "nan", "inf", "-inf"):
            with self.subTest(value=value):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings(DB_POOL_TIMEOUT=value)
                self.assertIn("db_pool_timeout", str(raised.exception))

    def test_pool_recycle_must_be_positive(self):
        for value in ("0", "-1"):
            with self.subTest(value=value):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings(DB_POOL_RECYCLE=value)
                self.assertIn("db_pool_recycle", str(raised.exception))

    def test_invalid_pool_settings_do_not_leak_secrets(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DB_POOL_SIZE="0")

        assert_no_secret_leak(
            self, raised.exception, VALID_SECRET_KEY, VALID_DATABASE_URL
        )


class RequiredSettingsTests(unittest.TestCase):
    def test_missing_required_settings_raise_configuration_errors(self):
        with isolated_environment():
            with self.assertRaises(ConfigurationError) as raised:
                Settings(_env_file=None)

        message = str(raised.exception)
        self.assertIn("database_url", message)
        self.assertIn("secret_key", message)
        assert_no_secret_leak(self, raised.exception)

    def test_missing_secret_key_does_not_leak_database_url(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_values({"DATABASE_URL": VALID_DATABASE_URL})

        message = str(raised.exception)
        self.assertIn("secret_key", message)
        assert_no_secret_leak(
            self, raised.exception, DATABASE_PASSWORD, VALID_DATABASE_URL
        )

    def test_missing_database_url_does_not_leak_secret_key(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_values({"SECRET_KEY": VALID_SECRET_KEY})

        message = str(raised.exception)
        self.assertIn("database_url", message)
        assert_no_secret_leak(self, raised.exception, VALID_SECRET_KEY)

    def test_model_validate_errors_are_sanitized(self):
        with isolated_environment():
            with self.assertRaises(ConfigurationError) as raised:
                Settings.model_validate(
                    {
                        "environment": "banana",
                        "database_url": VALID_DATABASE_URL,
                        "secret_key": VALID_SECRET_KEY,
                    }
                )

        message = str(raised.exception)
        self.assertIn("environment", message)
        assert_no_secret_leak(
            self, raised.exception, VALID_SECRET_KEY, DATABASE_PASSWORD
        )


class DatabaseUrlValidationTests(unittest.TestCase):
    def test_empty_database_url_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DATABASE_URL="")

        self.assertIn("DATABASE_URL", str(raised.exception))
        assert_no_secret_leak(self, raised.exception, VALID_SECRET_KEY)

    def test_unsupported_database_scheme_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(
                DATABASE_URL="mysql://test_user:test_password@localhost:3306/test_db"
            )

        message = str(raised.exception)
        self.assertIn("postgresql+asyncpg", message)
        assert_no_secret_leak(self, raised.exception, "test_password")

    def test_render_postgresql_scheme_is_normalized_to_asyncpg(self):
        render_url = (
            "postgresql://test_user:test_password@localhost:5432/test_db"
        )
        settings = build_settings(DATABASE_URL=render_url)

        self.assertEqual(
            settings.database_url.get_secret_value(),
            "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db",
        )
        self.assertNotIn(DATABASE_PASSWORD, repr(settings))

    def test_postgres_scheme_alias_is_normalized_to_asyncpg(self):
        settings = build_settings_from_kwargs(
            database_url="postgres://test_user:test_password@localhost:5432/test_db"
        )
        self.assertEqual(
            settings.database_url.get_secret_value(),
            "postgresql+asyncpg://test_user:test_password@localhost:5432/test_db",
        )

    def test_render_sslmode_query_parameter_is_adapted_for_asyncpg(self):
        settings = build_settings_from_kwargs(
            database_url=(
                "postgresql://test_user:test_password@render-host:5432/test_db"
                "?sslmode=require&application_name=m-entry"
            )
        )
        self.assertEqual(
            settings.database_url.get_secret_value(),
            "postgresql+asyncpg://test_user:test_password@render-host:5432/"
            "test_db?ssl=require&application_name=m-entry",
        )

    def test_existing_ssl_query_parameter_takes_precedence_over_sslmode(self):
        settings = build_settings_from_kwargs(
            database_url=(
                "postgresql://test_user:test_password@localhost:5432/test_db"
                "?ssl=verify-full&sslmode=require"
            )
        )
        self.assertEqual(
            settings.database_url.get_secret_value(),
            "postgresql+asyncpg://test_user:test_password@localhost:5432/"
            "test_db?ssl=verify-full",
        )

    def test_database_url_requires_host(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(DATABASE_URL="postgresql+asyncpg:///test_db")

        self.assertIn("host", str(raised.exception))

    def test_database_url_requires_database_name(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(
                DATABASE_URL="postgresql+asyncpg://test_user:test_password@localhost:5432"
            )

        self.assertIn("database name", str(raised.exception))

    def test_database_url_rejects_invalid_port(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(
                DATABASE_URL="postgresql+asyncpg://test_user:test_password@localhost:notaport/test_db"
            )

        self.assertIn("port", str(raised.exception))

    def test_valid_asyncpg_database_url_is_accepted(self):
        settings = build_settings(DATABASE_URL=VALID_DATABASE_URL)
        self.assertEqual(settings.database_url.get_secret_value(), VALID_DATABASE_URL)

    def test_database_url_rejects_surrounding_whitespace_and_newlines(self):
        values = (
            " " + VALID_DATABASE_URL,
            VALID_DATABASE_URL + " ",
            "\t" + VALID_DATABASE_URL,
            VALID_DATABASE_URL + "\n",
        )
        for value in values:
            with self.subTest(value=repr(value)):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings_from_kwargs(database_url=value)
                self.assertIn("whitespace", str(raised.exception))

    def test_database_url_rejects_empty_port(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(
                database_url=(
                    "postgresql+asyncpg://test_user:test_password@"
                    "localhost:/test_db"
                )
            )

        self.assertIn("empty port", str(raised.exception))

    def test_database_url_rejects_port_zero(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(
                database_url=(
                    "postgresql+asyncpg://test_user:test_password@"
                    "localhost:0/test_db"
                )
            )

        self.assertIn("port", str(raised.exception))

    def test_database_url_rejects_out_of_range_port(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(
                database_url=(
                    "postgresql+asyncpg://test_user:test_password@"
                    "localhost:65536/test_db"
                )
            )

        self.assertIn("port", str(raised.exception))

    def test_database_url_rejects_uppercase_scheme(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(
                database_url=(
                    "POSTGRESQL+ASYNCPG://test_user:test_password@"
                    "localhost:5432/test_db"
                )
            )

        self.assertIn("scheme", str(raised.exception))

    def test_database_url_rejects_additional_path_segments(self):
        paths = ("/test_db/extra", "//test_db", "/test_db/")
        for path in paths:
            with self.subTest(path=path):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings_from_kwargs(
                        database_url=(
                            "postgresql+asyncpg://test_user:test_password@"
                            f"localhost:5432{path}"
                        )
                    )

                self.assertIn("path segments", str(raised.exception))

    def test_database_url_rejects_fragments(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(
                database_url=(
                    "postgresql+asyncpg://test_user:test_password@"
                    "localhost:5432/test_db#fragment"
                )
            )

        self.assertIn("fragment", str(raised.exception))

    def test_database_url_accepts_query_parameters(self):
        database_url = VALID_DATABASE_URL + "?ssl=require"
        settings = build_settings_from_kwargs(database_url=database_url)
        self.assertEqual(settings.database_url.get_secret_value(), database_url)

    def test_database_url_accepts_valid_ipv6_host(self):
        database_url = (
            "postgresql+asyncpg://test_user:test_password@[::1]:5432/test_db"
        )
        settings = build_settings_from_kwargs(database_url=database_url)
        self.assertEqual(settings.database_url.get_secret_value(), database_url)



class CorsSettingsTests(unittest.TestCase):
    def test_cors_defaults_allow_local_frontend_origins(self):
        settings = build_settings()

        self.assertEqual(
            settings.cors_origins,
            ["http://localhost:5173", "http://127.0.0.1:5173"],
        )
        self.assertEqual(
            settings.cors_allow_methods,
            ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        )
        self.assertEqual(
            settings.cors_allow_headers,
            ["Authorization", "Content-Type", "Accept"],
        )

    def test_cors_values_are_parsed_from_comma_separated_environment(self):
        settings = build_settings(
            CORS_ORIGINS=(
                "https://m-entry-frontend.onrender.com/, "
                "https://tickets.example.com,"
                "https://m-entry-frontend.onrender.com"
            ),
            CORS_ALLOW_METHODS="get, post, GET, options",
            CORS_ALLOW_HEADERS="Authorization, content-type, CONTENT-TYPE, X-Request-Id",
        )

        self.assertEqual(
            settings.cors_origins,
            [
                "https://m-entry-frontend.onrender.com",
                "https://tickets.example.com",
            ],
        )
        self.assertEqual(
            settings.cors_allow_methods, ["GET", "POST", "OPTIONS"]
        )
        self.assertEqual(
            settings.cors_allow_headers,
            ["Authorization", "content-type", "X-Request-Id"],
        )

    def test_wildcard_cors_origin_is_supported(self):
        settings = build_settings(CORS_ORIGINS="*")
        self.assertEqual(settings.cors_origins, ["*"])

    def test_empty_cors_origins_are_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(CORS_ORIGINS=" , ")
        self.assertIn("CORS_ORIGINS", str(raised.exception))

    def test_invalid_cors_origins_are_rejected(self):
        invalid_origins = (
            "m-entry-frontend.onrender.com",
            "ftp://example.com",
            "https://user:password@example.com",
            "https://example.com/api",
            "https://example.com/?next=/",
            "https://example.com/#section",
        )
        for origin in invalid_origins:
            with self.subTest(origin=origin):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings(CORS_ORIGINS=origin)
                self.assertIn("CORS_ORIGINS", str(raised.exception))
                self.assertNotIn("password", str(raised.exception))

    def test_invalid_cors_methods_or_headers_are_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(CORS_ALLOW_METHODS="GET, GET POST")
        self.assertIn("CORS_ALLOW_METHODS", str(raised.exception))

        with self.assertRaises(ConfigurationError) as raised:
            build_settings(CORS_ALLOW_HEADERS="Authorization, Bad Header")
        self.assertIn("CORS_ALLOW_HEADERS", str(raised.exception))


class SecretKeyValidationTests(unittest.TestCase):
    def test_empty_secret_key_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(SECRET_KEY="")

        self.assertIn("SECRET_KEY", str(raised.exception))

    def test_short_secret_key_is_rejected(self):
        short_secret = "short-secret-value"
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(SECRET_KEY=short_secret)

        self.assertIn("32 bytes", str(raised.exception))
        assert_no_secret_leak(self, raised.exception, short_secret)

    def test_secret_key_minimum_length_is_measured_in_utf8_bytes(self):
        thirty_two_bytes = "é" * 16
        thirty_bytes = "é" * 15

        accepted = build_settings(SECRET_KEY=thirty_two_bytes)
        self.assertEqual(accepted.secret_key.get_secret_value(), thirty_two_bytes)

        with self.assertRaises(ConfigurationError) as raised:
            build_settings(SECRET_KEY=thirty_bytes)
        self.assertIn("32 bytes", str(raised.exception))

    def test_whitespace_only_secret_key_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(secret_key="   ")

        self.assertIn("SECRET_KEY", str(raised.exception))

    def test_secret_key_rejects_surrounding_whitespace(self):
        padded_secret = " " + VALID_SECRET_KEY + "\t"
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(secret_key=padded_secret)

        self.assertIn("whitespace", str(raised.exception))
        assert_no_secret_leak(self, raised.exception, VALID_SECRET_KEY, padded_secret)

    def test_surrounding_whitespace_cannot_satisfy_secret_key_minimum(self):
        padded_secret = " " + "a" * 30 + " "
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(secret_key=padded_secret)

        self.assertIn("32 bytes", str(raised.exception))

    def test_production_rejects_placeholder_secret_key_variants(self):
        placeholders = (
            "CHANGE_ME_TO_A_GENERATED_SECRET_VALUE_123",
            "CHANGE-ME-TO-A-GENERATED-SECRET-VALUE-123",
            "REPLACE_ME_WITH_A_REAL_SECRET_VALUE_12345",
            "YOUR_SECRET_HERE_REPLACE_WITH_REAL_VALUE_123",
            "PLACEHOLDER_SECRET_VALUE_THAT_IS_LONG_ENOUGH",
        )
        for placeholder in placeholders:
            with self.subTest(placeholder=placeholder):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings_from_kwargs(
                        environment="production", secret_key=placeholder
                    )
                self.assertIn("placeholder", str(raised.exception))
                assert_no_secret_leak(self, raised.exception, placeholder)

    def test_placeholder_secret_key_is_allowed_outside_production(self):
        settings = build_settings_from_kwargs(
            environment="development", secret_key=PRODUCTION_PLACEHOLDER_SECRET
        )
        self.assertEqual(
            settings.secret_key.get_secret_value(), PRODUCTION_PLACEHOLDER_SECRET
        )

    def test_production_rejects_placeholder_database_password_variants(self):
        placeholders = (
            "CHANGE_ME_DB_PASSWORD",
            "CHANGE-ME-DB-PASSWORD",
            "REPLACE_ME_DB_PASSWORD",
            "YOUR_SECRET_HERE",
            "PLACEHOLDER_PASSWORD",
        )
        for placeholder in placeholders:
            placeholder_url = (
                f"postgresql+asyncpg://test_user:{placeholder}@"
                "localhost:5432/test_db"
            )
            with self.subTest(placeholder=placeholder):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings_from_kwargs(
                        environment="production", database_url=placeholder_url
                    )
                self.assertIn("placeholder", str(raised.exception))

    def test_production_allows_placeholder_like_database_username_and_name(self):
        credentials = (
            ("change_me_user", "placeholder_db"),
            ("YOUR_SECRET_HERE_user", "REPLACE_ME_db"),
        )
        for username, database_name in credentials:
            database_url = (
                f"postgresql+asyncpg://{username}:real_password_123@"
                f"localhost:5432/{database_name}"
            )
            with self.subTest(username=username, database_name=database_name):
                settings = build_settings_from_kwargs(
                    environment="production", database_url=database_url
                )
                self.assertEqual(
                    settings.database_url.get_secret_value(), database_url
                )


class ApplicationMetadataValidationTests(unittest.TestCase):
    def test_whitespace_only_app_name_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(app_name="   ")

        self.assertIn("APP_NAME", str(raised.exception))

    def test_whitespace_only_app_version_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings_from_kwargs(app_version="\t")

        self.assertIn("APP_VERSION", str(raised.exception))


class TracebackSecurityTests(unittest.TestCase):
    def test_default_traceback_does_not_include_submitted_values(self):
        secret = "traceback-secret-value-0123456789abcdef"
        database_url = (
            "postgresql+asyncpg://test_user:traceback-db-password@"
            "localhost:5432/test_db"
        )
        invalid_cases = (
            {"environment": "banana"},
            {"secret_key": "short"},
            {
                "database_url": (
                    "mysql://test_user:traceback-db-password@"
                    "localhost:3306/test_db"
                )
            },
        )

        for overrides in invalid_cases:
            with self.subTest(overrides=tuple(overrides)):
                try:
                    build_settings_from_kwargs(
                        database_url=overrides.get("database_url", database_url),
                        secret_key=overrides.get("secret_key", secret),
                        **{
                            key: value
                            for key, value in overrides.items()
                            if key not in ("database_url", "secret_key")
                        },
                    )
                except ConfigurationError as exc:
                    rendered = "".join(traceback.format_exception(exc))
                else:
                    self.fail("expected ConfigurationError")

                self.assertNotIn(secret, rendered)
                self.assertNotIn("traceback-db-password", rendered)
                self.assertNotIn(database_url, rendered)


class EnvironmentValidationTests(unittest.TestCase):
    def test_unsupported_environment_is_rejected(self):
        with self.assertRaises(ConfigurationError) as raised:
            build_settings(ENVIRONMENT="banana")

        self.assertIn("environment", str(raised.exception))

    def test_supported_environments_are_accepted(self):
        debug_by_environment = {
            "development": "true",
            "testing": "true",
            "staging": "false",
            "production": "false",
        }
        for environment, debug in debug_by_environment.items():
            with self.subTest(environment=environment):
                settings = build_settings(ENVIRONMENT=environment, DEBUG=debug)
                self.assertEqual(settings.environment, environment)

    def test_staging_and_production_reject_debug_enabled(self):
        for environment in ("staging", "production"):
            with self.subTest(environment=environment):
                with self.assertRaises(ConfigurationError) as raised:
                    build_settings(ENVIRONMENT=environment, DEBUG="true")
                self.assertIn("DEBUG", str(raised.exception))

    def test_development_and_testing_allow_debug_enabled(self):
        for environment in ("development", "testing"):
            with self.subTest(environment=environment):
                settings = build_settings(ENVIRONMENT=environment, DEBUG="true")
                self.assertIs(settings.debug, True)


if __name__ == "__main__":
    unittest.main()
