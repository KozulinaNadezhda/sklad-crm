from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_roles
from app.enums import Role
from app.models import AppUser, Tenant, Worker
from app.routers.auth import user_out
from app.schemas import UserOut
from app.security import hash_password

router = APIRouter(prefix="/api/users", tags=["users"])


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    password: str = Field(min_length=6)
    role: Role
    full_name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    organization: Optional[str] = None
    tenant_id: Optional[int] = None
    worker_id: Optional[int] = None

    @model_validator(mode="after")
    def _links(self):
        if self.role == Role.TENANT and not self.tenant_id:
            raise ValueError("Для роли tenant укажите tenant_id")
        if self.role == Role.WORKER and not self.worker_id:
            raise ValueError("Для роли worker укажите worker_id")
        return self


@router.post("", response_model=UserOut, status_code=201,
             summary="Создать учётную запись (управляющий / арендатор / рабочий)")
def create_user(data: UserCreate, db: Session = Depends(get_db),
                _: AppUser = Depends(require_roles(Role.MANAGER))):
    if db.scalar(select(AppUser.id).where(AppUser.username == data.username)):
        raise HTTPException(409, "Логин занят")
    if data.tenant_id and db.get(Tenant, data.tenant_id) is None:
        raise HTTPException(404, "Арендатор не найден")
    if data.worker_id and db.get(Worker, data.worker_id) is None:
        raise HTTPException(404, "Исполнитель не найден")
    payload = data.model_dump(exclude={"password"})
    user = AppUser(**payload, password_hash=hash_password(data.password))
    db.add(user)
    db.commit()
    return user_out(user)


class PasswordResetIn(BaseModel):
    tenant_id: Optional[int] = None
    worker_id: Optional[int] = None
    new_password: str = Field(min_length=6)

    @model_validator(mode="after")
    def _target(self):
        if bool(self.tenant_id) == bool(self.worker_id):
            raise ValueError("Укажите либо tenant_id, либо worker_id")
        return self


@router.post("/reset-password", summary="Сбросить пароль арендатора или рабочего")
def reset_password(
    data: PasswordResetIn,
    db: Session = Depends(get_db),
    _: AppUser = Depends(require_roles(Role.MANAGER)),
):
    if data.tenant_id:
        user = db.scalar(select(AppUser).where(AppUser.tenant_id == data.tenant_id))
        if user is None:
            raise HTTPException(404, "Учётная запись арендатора не найдена")
    else:
        user = db.scalar(select(AppUser).where(AppUser.worker_id == data.worker_id))
        if user is None:
            raise HTTPException(404, "Учётная запись рабочего не найдена")

    user.password_hash = hash_password(data.new_password)
    db.add(user)
    db.commit()
    return {"message": "Пароль успешно сброшен"}
