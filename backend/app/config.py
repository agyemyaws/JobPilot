from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    database_url: str
    supabase_url: str = ""
    # Optional legacy HS256 verifier — ES256 tokens use public JWKS from SUPABASE_URL instead.
    # Never put Supabase's private signing key here; only the JWT secret for HS256 if enabled.
    supabase_jwt_secret: str = ""

    anthropic_api_key: str = ""
    groq_api_key: str = ""
    jina_api_key: str = ""

    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dim: int = 384

    app_env: str = "development"
    debug: bool = True
    sql_echo: bool = False
    allowed_origins: str = "http://localhost:3000"
    rate_limit_per_minute: int = 120

    @model_validator(mode="after")
    def resolve_supabase_url(self) -> "Settings":
        if not self.supabase_url and "db." in self.database_url and ".supabase" in self.database_url:
            ref = self.database_url.split("db.")[1].split(".supabase")[0]
            self.supabase_url = f"https://{ref}.supabase.co"
        if not self.supabase_url:
            raise ValueError(
                "SUPABASE_URL is required (set it in .env or use a Supabase DATABASE_URL)"
            )
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
