"""
VoxNexa backend settings.

IMPORTANT: We read GEMINI_API_KEY directly from the .env file and inject it
into os.environ BEFORE pydantic-settings builds the Settings object.  This
ensures a stale system-level environment variable (set by a previous install)
never silently overrides the key in the project's .env file.
"""
import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _key_from_env_file() -> str:
    """Return the GEMINI_API_KEY value from the nearest .env file, or ''."""
    candidates = [
        Path(__file__).resolve().parents[2] / ".env",   # <repo>/.env
        Path(__file__).resolve().parent.parent / ".env", # backend/.env
    ]
    for path in candidates:
        if path.exists():
            for raw in path.read_text(encoding="utf-8").splitlines():
                line = raw.strip()
                if line.startswith("GEMINI_API_KEY=") and not line.startswith("#"):
                    return line.split("=", 1)[1].strip()
    return ""


# Overwrite the process env var with the file value so pydantic always uses it.
_file_key = _key_from_env_file()
if _file_key:
    os.environ["GEMINI_API_KEY"] = _file_key


class Settings(BaseSettings):
    # Database
    mongodb_uri: str = "mongodb://localhost:27017"
    echo_mongodb_db: str = "voxnexa"
    
    # Google Gemini (FREE forever!)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash"
    gemini_embedding_model: str = "models/text-embedding-004"
    
    # Security
    admin_bootstrap_token: str = ""
    jwt_secret: str = "development-only-change-me"
    frontend_origin: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        extra="ignore",
    )


settings = Settings()
