from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit, urlunsplit

from pydantic import Field, SecretStr, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"

Environment = Literal["development", "testing", "staging", "production"]

SUPPORTED_DATABASE_SCHEME = "postgresql+asyncpg"
POSTGRES_SCHEME_ALIASES = (
    ("postgres://", f"{SUPPORTED_DATABASE_SCHEME}://"),
    ("postgresql://", f"{SUPPORTED_DATABASE_SCHEME}://"),
)
SECRET_KEY_MIN_BYTES = 32
RESTRICTED_DEBUG_ENVIRONMENTS = ("staging", "production")
PLACEHOLDER_MARKERS = (
    "CHANGE_ME",
    "CHANGEME",
    "REPLACE_ME",
    "YOUR_SECRET_HERE",
    "PLACEHOLDER",
)
DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
DEFAULT_CORS_ALLOW_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
DEFAULT_CORS_ALLOW_HEADERS = ["Authorization", "Content-Type", "Accept"]
HEADER_TOKEN_PATTERN = re.compile(r"^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$")


class ConfigurationError(RuntimeError):
    """Raised when application configuration is missing or unsafe."""


def _normalize_database_url(value):
    if isinstance(value, SecretStr):
        raw_value = value.get_secret_value()
        preserve_secret = True
    elif isinstance(value, str):
        raw_value = value
        preserve_secret = False
    else:
        return value

    normalized = raw_value
    for prefix, replacement in POSTGRES_SCHEME_ALIASES:
        if normalized.startswith(prefix):
            normalized = replacement + normalized[len(prefix) :]
            break

    try:
        parsed = urlsplit(normalized)
    except ValueError:
        return SecretStr(normalized) if preserve_secret else normalized

    if parsed.query:
        pairs = parse_qsl(parsed.query, keep_blank_values=True)
        has_ssl = any(key.lower() == "ssl" for key, _ in pairs)
        normalized_pairs = []
        for key, item_value in pairs:
            if key.lower() == "sslmode":
                if has_ssl:
                    continue
                normalized_pairs.append(("ssl", item_value))
                has_ssl = True
            else:
                normalized_pairs.append((key, item_value))
        normalized = urlunsplit(
            parsed._replace(query=urlencode(normalized_pairs, doseq=False))
        )

    return SecretStr(normalized) if preserve_secret else normalized


def _parse_csv_values(value):
    if isinstance(value, str):
        values = value.split(",")
    elif isinstance(value, (list, tuple)):
        values = value
    else:
        return value

    parsed = []
    for item in values:
        if not isinstance(item, str):
            continue
        item = item.strip()
        if item:
            parsed.append(item)
    return parsed


def _dedupe_preserving_order(values):
    return list(dict.fromkeys(values))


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
    database_source: Literal["local", "supabase"] = "local"
    database_url: SecretStr
    supabase_database_url: SecretStr | None = None
    secret_key: SecretStr
    db_pool_size: int = Field(default=5, gt=0)
    db_max_overflow: int = Field(default=10, ge=0)
    db_pool_timeout: float = Field(default=30.0, gt=0, allow_inf_nan=False)
    db_pool_recycle: int = Field(default=1800, gt=0)
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: list(DEFAULT_CORS_ORIGINS)
    )
    cors_allow_methods: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: list(DEFAULT_CORS_ALLOW_METHODS)
    )
    cors_allow_headers: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: list(DEFAULT_CORS_ALLOW_HEADERS)
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value):
        values = _parse_csv_values(value)
        if not isinstance(values, list):
            return values
        normalized = [
            item.rstrip("/") if item != "*" else item
            for item in values
        ]
        return _dedupe_preserving_order(normalized)

    @field_validator("cors_allow_methods", mode="before")
    @classmethod
    def _parse_cors_methods(cls, value):
        values = _parse_csv_values(value)
        if not isinstance(values, list):
            return values
        return _dedupe_preserving_order(item.upper() for item in values)

    @field_validator("cors_allow_headers", mode="before")
    @classmethod
    def _parse_cors_headers(cls, value):
        values = _parse_csv_values(value)
        if not isinstance(values, list):
            return values
        deduped = []
        seen = set()
        for item in values:
            key = item.lower()
            if key not in seen:
                seen.add(key)
                deduped.append(item)
        return deduped

    @model_validator(mode="before")
    @classmethod
    def _select_database_url(cls, data):
        if not isinstance(data, dict):
            return data

        data = dict(data)
        source = data.get("database_source", "local")
        if isinstance(source, str):
            source = source.strip().lower()
            data["database_source"] = source

        if source == "supabase":
            supabase_url = data.get("supabase_database_url")
            if isinstance(supabase_url, SecretStr):
                supabase_url = supabase_url.get_secret_value()
            if not supabase_url:
                raise ConfigurationError(
                    "SUPABASE_DATABASE_URL must be set when "
                    "DATABASE_SOURCE=supabase"
                )
            normalized_url = _normalize_database_url(supabase_url)
            data["supabase_database_url"] = normalized_url
            data["database_url"] = normalized_url
        elif "database_url" in data:
            data["database_url"] = _normalize_database_url(
                data["database_url"]
            )
        return data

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
            *self._cors_errors(),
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
        url_name = (
            "SUPABASE_DATABASE_URL"
            if self.database_source == "supabase"
            else "DATABASE_URL"
        )
        if not value.strip():
            return [f"{url_name} must not be empty"]
        if value != value.strip():
            return [f"{url_name} must not contain leading or trailing whitespace"]
        if "\n" in value or "\r" in value:
            return [f"{url_name} must not contain line breaks"]

        errors = []
        expected_prefix = f"{SUPPORTED_DATABASE_SCHEME}://"
        if not value.startswith(expected_prefix):
            errors.append(
                f"{url_name} must use the {SUPPORTED_DATABASE_SCHEME}:// scheme"
            )

        try:
            parsed = urlsplit(value)
        except ValueError:
            return [f"{url_name} is not a valid URL"]

        if not parsed.hostname:
            errors.append(f"{url_name} must include a host")

        if parsed.path in ("", "/"):
            errors.append(f"{url_name} must include a database name")
        elif not re.fullmatch(r"/[^/]+", parsed.path):
            errors.append(
                f"{url_name} must include a single database name without "
                "additional path segments"
            )

        if parsed.fragment:
            errors.append(f"{url_name} must not include a fragment")

        hostport = parsed.netloc.rsplit("@", 1)[-1]
        explicit_port = None
        if hostport.startswith("["):
            closing_bracket = hostport.find("]")
            if closing_bracket == -1:
                errors.append(f"{url_name} contains an invalid host")
            else:
                remainder = hostport[closing_bracket + 1 :]
                if not remainder:
                    pass
                elif remainder.startswith(":"):
                    explicit_port = remainder[1:]
                else:
                    errors.append(f"{url_name} contains an invalid host")
        elif hostport.count(":") > 1:
            errors.append(f"{url_name} contains an invalid host")
        elif ":" in hostport:
            explicit_port = hostport.rsplit(":", 1)[1]

        if explicit_port == "":
            errors.append(f"{url_name} must not include an empty port")
        else:
            try:
                port = parsed.port
            except ValueError:
                errors.append(f"{url_name} contains an invalid port")
            else:
                if port is not None and not 1 <= port <= 65535:
                    errors.append(f"{url_name} contains an invalid port")

        if self.environment == "production":
            password = unquote(parsed.password or "")
            if _contains_placeholder(password):
                errors.append(
                    f"{url_name} must not use placeholder credentials in production"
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

    def _cors_errors(self) -> list[str]:
        errors = []
        if not self.cors_origins:
            errors.append("CORS_ORIGINS must include at least one origin")
        for origin in self.cors_origins:
            if origin == "*":
                continue
            try:
                parsed = urlsplit(origin)
            except ValueError:
                errors.append("CORS_ORIGINS contains an invalid origin")
                continue
            if (
                parsed.scheme not in ("http", "https")
                or not parsed.hostname
            ):
                errors.append(
                    "CORS_ORIGINS entries must be http(s) origins"
                )
            elif (
                parsed.username
                or parsed.password
                or parsed.path
                or parsed.query
                or parsed.fragment
            ):
                errors.append(
                    "CORS_ORIGINS entries must not include credentials, paths, "
                    "query strings, or fragments"
                )

        if not self.cors_allow_methods:
            errors.append("CORS_ALLOW_METHODS must include at least one method")
        for method in self.cors_allow_methods:
            if method != "*" and not re.fullmatch(r"[A-Z]+", method):
                errors.append(
                    "CORS_ALLOW_METHODS entries must be HTTP method names or *"
                )
                break

        if not self.cors_allow_headers:
            errors.append("CORS_ALLOW_HEADERS must include at least one header")
        for header in self.cors_allow_headers:
            if header != "*" and not HEADER_TOKEN_PATTERN.fullmatch(header):
                errors.append(
                    "CORS_ALLOW_HEADERS entries must be HTTP header names or *"
                )
                break
        return errors


@lru_cache
def get_settings() -> Settings:
    return Settings()
