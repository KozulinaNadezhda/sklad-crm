from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://sklad:sklad@localhost:5432/sklad"
    secret_key: str = "change-me-in-production"
    access_token_expire_minutes: int = 60 * 12
    upload_dir: str = "uploads"
    max_upload_mb: int = 10
    # Через запятую. Для GitHub Pages и локального Vite.
    cors_origins: str = "http://localhost:5173,https://kozulinanadezhda.github.io"
    # Путь к TTF-шрифту с кириллицей для PDF (если пусто, ищем DejaVu Sans в системе).
    pdf_font_path: str = ""
    # Для разработки: создавать таблицы при старте. В проде используйте Alembic.
    create_tables_on_startup: bool = True


settings = Settings()
