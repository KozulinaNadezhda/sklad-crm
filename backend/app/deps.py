from typing import Optional
from fastapi import Depends, HTTPException, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWTError
from sqlalchemy.orm import Session

from app.database import get_db
from app.enums import Role
from app.models import AppUser
from app.security import decode_token

bearer = HTTPBearer(auto_error=False)


def _user_from_token(token: Optional[str], db: Session) -> AppUser:
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Требуется авторизация")
    try:
        payload = decode_token(token)
        user = db.get(AppUser, int(payload["sub"]))
    except (PyJWTError, KeyError, ValueError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Недействительный токен")
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Пользователь не найден или отключён")
    return user


def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer), db: Session = Depends(get_db)
) -> AppUser:
    return _user_from_token(creds.credentials if creds else None, db)


def get_current_user_or_query_token(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    token: Optional[str] = Query(None, description="JWT в query: для <img src> и ссылок на PDF"),
    db: Session = Depends(get_db),
) -> AppUser:
    return _user_from_token(creds.credentials if creds else token, db)


def require_roles(*roles: Role):
    def checker(user: AppUser = Depends(get_current_user)) -> AppUser:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Недостаточно прав")
        return user

    return checker
