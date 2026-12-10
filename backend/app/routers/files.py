from fastapi import APIRouter, Depends, File as FormFile, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_current_user_or_query_token
from app.models import AppUser
from app.schemas import FileOut
from app.services.files import get_file_or_404, save_upload, upload_root

router = APIRouter(prefix="/api/files", tags=["files"])


@router.post("", response_model=FileOut, status_code=201,
             summary="Загрузить фото или PDF (возвращает id для заявок, показаний и т.д.)")
def upload(file: UploadFile = FormFile(...), db: Session = Depends(get_db),
           user: AppUser = Depends(get_current_user)):
    row = save_upload(db, file, user)
    db.commit()
    return {"id": row.id, "original_name": row.original_name, "mime_type": row.mime_type,
            "size_bytes": row.size_bytes, "url": f"/api/files/{row.id}"}


@router.get("/{file_id}", summary="Скачать файл (токен можно передать в ?token=)")
def download(file_id: int, db: Session = Depends(get_db),
             _: AppUser = Depends(get_current_user_or_query_token)):
    row = get_file_or_404(db, file_id)
    path = upload_root() / row.stored_name
    if not path.exists():
        raise HTTPException(404, "Файл отсутствует на диске")
    return FileResponse(path, media_type=row.mime_type, filename=row.original_name,
                        content_disposition_type="inline")
