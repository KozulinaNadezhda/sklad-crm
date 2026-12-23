from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.enums import Role
from app.models import AppUser
from app.schemas import LoginIn, ProfileUpdateIn, TokenOut, UserOut
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


def user_out(u: AppUser) -> dict:
    return {
        "id": u.id, "name": u.full_name, "full_name": u.full_name, "role": u.role,
        "phone": u.phone, "email": u.email, "organization": u.organization,
        "tenant_id": u.tenant_id, "worker_id": u.worker_id,
        "specialty": u.worker.specialty if u.worker else None,
    }


def _login(data: LoginIn, db: Session, only_role: Optional[Role]) -> dict:
    user = db.scalar(select(AppUser).where(AppUser.username == data.username))
    if (
        user is None or not user.is_active or not verify_password(data.password, user.password_hash)
        or (only_role and user.role != only_role)
    ):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Неверный логин или пароль")
    return {"access_token": create_access_token(user.id, user.role.value), "user": user_out(user)}


@router.post("/login", response_model=TokenOut, summary="Вход (управляющий / арендатор / рабочий)")
def login(data: LoginIn, db: Session = Depends(get_db)):
    return _login(data, db, None)


@router.post("/worker-login", response_model=TokenOut, summary="Отдельный вход для исполнителей")
def worker_login(data: LoginIn, db: Session = Depends(get_db)):
    return _login(data, db, Role.WORKER)


@router.get("/me", response_model=UserOut)
def me(user: AppUser = Depends(get_current_user)):
    return user_out(user)


@router.patch("/me", response_model=UserOut, summary="Обновление профиля и смена пароля")
def update_me(
    data: ProfileUpdateIn,
    db: Session = Depends(get_db),
    user: AppUser = Depends(get_current_user),
):
    updates = data.model_dump(exclude_unset=True)

    current_password = updates.pop("current_password", None)
    new_password = updates.pop("new_password", None)

    if bool(current_password) != bool(new_password):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Для смены пароля укажите текущий и новый пароль",
        )

    if current_password and new_password:
        if not verify_password(current_password, user.password_hash):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Текущий пароль указан неверно")
        user.password_hash = hash_password(new_password)

    for field in ("phone", "email"):
        if field in updates:
            setattr(user, field, updates[field])

    db.add(user)
    db.commit()
    db.refresh(user)
    return user_out(user)
