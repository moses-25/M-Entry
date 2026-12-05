from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import unquote, urlsplit

from pydantic import Field, SecretStr, ValidationError, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

Environment = Literal["development", "testing", "staging", "production"]

SUPPORTED_DATABASE_SCHEME = "postgresql+asyncpg"
SECRET_KEY_MIN_BYTES = 32
RESTRICTED_DEBUG_ENVIRONMENTS = ("staging", "production")
PLACEHOLDER_MARKERS = (
    "CHANGE_ME",
    "CHANGEME",
    "REPLACE_ME",
    "YOUR_SECRET_HERE",
    "PLACEHOLDER",
)


class ConfigurationError(RuntimeError):
    """Raised when application configuration is missing or unsafe."""


def _format_validation_error(exc: ValidationError) -> str:
    details = []
    for error in exc.errors():
        location = ".".join(str(part) for part in error.get("loc", ())) or "settings"
        message = error.get("msg", "invalid value")
        details.append(f"{location}: {message}")
    return "Invalid configuration: " + "; ".join(details)


def _contains_placeholder(value: str) -> bool:
    normalized = re.sub(r"[\s_-]+", "_", value.strip().upper())
    return any(marker in normalized for marker in PLACEHOLDER_MARKERS)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        hide_input_in_errors=True,
    )

    app_name: str = Field(default="M-Entry API", min_length=1)
    app_version: str = Field(default="0.1.0", min_length=1)
    debug: bool = False
    environment: Environment = "development"
    database_url: SecretStr
    secret_key: SecretStr

    @model_validator(mode="wrap")
    @classmethod
    def _sanitize_validation_errors(cls, data, handler):
        try:
            result = handler(data)
        except ValidationError as exc:
            error = ConfigurationError(_format_validation_error(exc))
        except ConfigurationError:
            del data
            raise
        else:
            return result
        del data
        raise error

    @model_validator(mode="after")
    def _validate_configuration(self) -> Settings:
        errors = [
            *self._application_metadata_errors(),
            *self._database_url_errors(),
            *self._secret_key_errors(),
        ]
        if self.environment in RESTRICTED_DEBUG_ENVIRONMENTS and self.debug:
            errors.append(
                "DEBUG must be disabled when ENVIRONMENT is staging or production"
            )
        if errors:
            raise ConfigurationError("; ".join(errors))
        return self

    def _application_metadata_errors(self) -> list[str]:
        errors = []
        if not self.app_name.strip():
            errors.append("APP_NAME must not be empty")
        if not self.app_version.strip():
            errors.append("APP_VERSION must not be empty")
        return errors

    def _database_url_errors(self) -> list[str]:
        value = self.database_url.get_secret_value()
        if not value.strip():
            return ["DATABASE_URL must not be empty"]
        if value != value.strip():
            return ["DATABASE_URL must not contain leading or trailing whitespace"]
        if "\n" in value or "\r" in value:
            return ["DATABASE_URL must not contain line breaks"]

        errors = []
        expected_prefix = f"{SUPPORTED_DATABASE_SCHEME}://"
        if not value.startswith(expected_prefix):
            errors.append(
                f"DATABASE_URL must use the {SUPPORTED_DATABASE_SCHEME}:// scheme"
            )

        try:
            parsed = urlsplit(value)
        except ValueError:
            return ["DATABASE_URL is not a valid URL"]

        if not parsed.hostname:
            errors.append("DATABASE_URL must include a host")

        if parsed.path in ("", "/"):
            errors.append("DATABASE_URL must include a database name")
        elif not re.fullmatch(r"/[^/]+", parsed.path):
            errors.append(
                "DATABASE_URL must include a single database name without "
                "additional path segments"
            )

        if parsed.fragment:
            errors.append("DATABASE_URL must not include a fragment")

        hostport = parsed.netloc.rsplit("@", 1)[-1]
        explicit_port = None
        if hostport.startswith("["):
            closing_bracket = hostport.find("]")
            if closing_bracket == -1:
                errors.append("DATABASE_URL contains an invalid host")
            else:
                remainder = hostport[closing_bracket + 1 :]
                if not remainder:
                    pass
                elif remainder.startswith(":"):
                    explicit_port = remainder[1:]
                else:
                    errors.append("DATABASE_URL contains an invalid host")
        elif hostport.count(":") > 1:
            errors.append("DATABASE_URL contains an invalid host")
        elif ":" in hostport:
            explicit_port = hostport.rsplit(":", 1)[1]

        if explicit_port == "":
            errors.append("DATABASE_URL must not include an empty port")
        else:
            try:
                port = parsed.port
            except ValueError:
                errors.append("DATABASE_URL contains an invalid port")
            else:
                if port is not None and not 1 <= port <= 65535:
                    errors.append("DATABASE_URL contains an invalid port")

        if self.environment == "production":
            password = unquote(parsed.password or "")
            if _contains_placeholder(password):
                errors.append(
                    "DATABASE_URL must not use placeholder credentials in production"
                )
        return errors

    def _secret_key_errors(self) -> list[str]:
        value = self.secret_key.get_secret_value()
        stripped = value.strip()
        if not stripped:
            return ["SECRET_KEY must not be empty"]

        errors = []
        if stripped != value:
            errors.append("SECRET_KEY must not contain leading or trailing whitespace")
        if len(stripped.encode("utf-8")) < SECRET_KEY_MIN_BYTES:
            errors.append(
                f"SECRET_KEY must be at least {SECRET_KEY_MIN_BYTES} bytes long"
            )
        if self.environment == "production" and _contains_placeholder(stripped):
            errors.append("SECRET_KEY must not use a placeholder value in production")
        return errors


@lru_cache
def get_settings() -> Settings:
    return Settings()
