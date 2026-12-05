from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "M-Entry API"
    app_version: str = "0.1.0"
    debug: bool = False
    environment: str = "development"
    database_url: SecretStr
    secret_key: SecretStr


@lru_cache
def get_settings() -> Settings:
    return Settings()
