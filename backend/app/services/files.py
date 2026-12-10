from typing import Optional
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.models import AppUser, File

ALLOWED_MIME_PREFIXES = ("image/",)
ALLOWED_MIME = {"application/pdf"}


def upload_root() -> Path:
    root = Path(settings.upload_dir)
    root.mkdir(parents=True, exist_ok=True)
    return root


def save_upload(db: Session, upload: UploadFile, user: Optional[AppUser]) -> File:
    mime = upload.content_type or "application/octet-stream"
    if not (mime.startswith(ALLOWED_MIME_PREFIXES) or mime in ALLOWED_MIME):
        raise HTTPException(415, "Допустимы только изображения и PDF")

    data = upload.file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(413, f"Файл больше {settings.max_upload_mb} МБ")
    if not data:
        raise HTTPException(400, "Пустой файл")

    suffix = Path(upload.filename or "").suffix.lower()[:10]
    stored = f"{uuid.uuid4().hex}{suffix}"
    (upload_root() / stored).write_bytes(data)

    row = File(
        original_name=(upload.filename or stored)[:255], stored_name=stored, mime_type=mime,
        size_bytes=len(data), uploaded_by=user.id if user else None,
    )
    db.add(row)
    db.flush()
    return row


def get_file_or_404(db: Session, file_id: Optional[int]) -> File:
    row = db.get(File, file_id) if file_id else None
    if row is None:
        raise HTTPException(404, "Файл не найден")
    return row
