from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    secret_key: SecretStr = Field(min_length=32)
    database_url: str = "sqlite:///./flams.db"
    cookie_secure: bool = False
    cors_origins: str = "http://localhost:5861,http://127.0.0.1:5861"
    rate_limit_max_attempts: int = 5
    rate_limit_window_seconds: int = 60
    max_body_bytes: int = 1_048_576

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]
