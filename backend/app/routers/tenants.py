from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import require_roles
from app.enums import Role
from app.models import AppUser, Contract, Tenant
from app.schemas import TenantCreate, TenantOut, TenantUpdate
from app.serializers import tenant_out

router = APIRouter(prefix="/api/tenants", tags=["tenants"])
MANAGER = require_roles(Role.MANAGER)


def _load(db: Session, tenant_id: int) -> Tenant:
    t = db.scalar(
        select(Tenant).where(Tenant.id == tenant_id).options(
            selectinload(Tenant.contracts).selectinload(Contract.premises),
            selectinload(Tenant.contracts).selectinload(Contract.signed_scan),
        )
    )
    if t is None:
        raise HTTPException(404, "Арендатор не найден")
    return t


@router.get("", response_model=List[TenantOut], summary="Контрагенты вместе с договорами")
def list_tenants(
    past_only: bool = Query(False, description="В contracts оставить только прошлые договоры"),
    db: Session = Depends(get_db),
    _: AppUser = Depends(MANAGER),
):
    tenants = db.scalars(
        select(Tenant).order_by(Tenant.id).options(
            selectinload(Tenant.contracts).selectinload(Contract.premises),
            selectinload(Tenant.contracts).selectinload(Contract.signed_scan),
        )
    ).all()
    return [tenant_out(t, past_only) for t in tenants]


@router.get("/{tenant_id}", response_model=TenantOut)
def get_tenant(
    tenant_id: int, past_only: bool = False, db: Session = Depends(get_db),
    _: AppUser = Depends(MANAGER),
):
    return tenant_out(_load(db, tenant_id), past_only)


@router.post("", response_model=TenantOut, status_code=201, summary="Новый контрагент")
def create_tenant(data: TenantCreate, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    t = Tenant(**data.model_dump())
    db.add(t)
    db.commit()
    return tenant_out(_load(db, t.id))


@router.patch("/{tenant_id}", response_model=TenantOut, summary="Изменить данные / статус надёжности / долг")
def update_tenant(
    tenant_id: int, data: TenantUpdate, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)
):
    t = _load(db, tenant_id)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(t, key, value)
    db.commit()
    return tenant_out(_load(db, tenant_id))
