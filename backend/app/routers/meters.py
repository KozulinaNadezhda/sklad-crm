from typing import List, Optional
from datetime import date, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import require_roles
from app.enums import OPEN_CONTRACT_STATUSES, ReadingStatus, Role
from app.models import AppUser, Contract, File, Meter, MeterReading, Premises
from app.schemas import (
    MeterCreate, MeterOut, ReadingBatchIn, ReadingCreate, ReadingOut, RejectIn,
)
from app.serializers import meter_out, reading_out

router = APIRouter(prefix="/api", tags=["meters"])
MANAGER = require_roles(Role.MANAGER)
MANAGER_OR_TENANT = require_roles(Role.MANAGER, Role.TENANT)


def _tenant_premises_ids(db: Session, tenant_id: Optional[int]) -> List[int]:
    return list(db.scalars(select(Contract.premises_id).where(
        Contract.tenant_id == tenant_id, Contract.status.in_(OPEN_CONTRACT_STATUSES))))


@router.get("/meters", response_model=List[MeterOut], summary="Приборы учёта")
def list_meters(
    premises_id: Optional[int] = None, db: Session = Depends(get_db),
    user: AppUser = Depends(MANAGER_OR_TENANT),
):
    q = select(Meter).order_by(Meter.id)
    if user.role == Role.TENANT:
        q = q.where(Meter.premises_id.in_(_tenant_premises_ids(db, user.tenant_id)))
    if premises_id:
        q = q.where(Meter.premises_id == premises_id)
    return [meter_out(m) for m in db.scalars(q)]


@router.post("/meters", response_model=MeterOut, status_code=201, summary="Привязать прибор к помещению")
def create_meter(data: MeterCreate, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    if db.get(Premises, data.premises_id) is None:
        raise HTTPException(404, "Помещение не найдено")
    m = Meter(**data.model_dump())
    db.add(m)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Прибор с таким серийным номером уже существует")
    return meter_out(m)


@router.get("/readings", response_model=List[ReadingOut], summary="Показания приборов")
def list_readings(
    status: Optional[ReadingStatus] = None, meter_id: Optional[int] = None,
    premises_id: Optional[int] = None, db: Session = Depends(get_db),
    user: AppUser = Depends(MANAGER_OR_TENANT),
):
    q = select(MeterReading).join(Meter).order_by(MeterReading.date.desc(), MeterReading.id.desc())
    if user.role == Role.TENANT:
        q = q.where(Meter.premises_id.in_(_tenant_premises_ids(db, user.tenant_id)))
    if status:
        q = q.where(MeterReading.status == status)
    if meter_id:
        q = q.where(MeterReading.meter_id == meter_id)
    if premises_id:
        q = q.where(Meter.premises_id == premises_id)
    return [reading_out(r) for r in db.scalars(q)]


def _create_reading(db: Session, data: ReadingCreate, user: AppUser) -> MeterReading:
    meter = db.get(Meter, data.meter_id)
    if meter is None or meter.premises_id not in _tenant_premises_ids(db, user.tenant_id):
        raise HTTPException(404, f"Прибор {data.meter_id} не найден среди ваших помещений")
    if data.photo_file_id and db.get(File, data.photo_file_id) is None:
        raise HTTPException(404, "Фото не найдено, сначала загрузите его через POST /api/files")

    previous = db.scalar(
        select(MeterReading.current_value)
        .where(MeterReading.meter_id == meter.id, MeterReading.status == ReadingStatus.ACCEPTED)
        .order_by(MeterReading.date.desc(), MeterReading.id.desc()).limit(1)
    ) or Decimal(0)
    if Decimal(str(data.current_value)) < previous:
        raise HTTPException(422, f"Показание не может быть меньше предыдущего ({previous})")

    r = MeterReading(
        meter_id=meter.id, tenant_id=user.tenant_id, date=data.date or date.today(),
        previous_value=previous, current_value=data.current_value,
        photo_file_id=data.photo_file_id, status=ReadingStatus.PENDING,
    )
    db.add(r)
    return r


@router.post("/readings", response_model=ReadingOut, status_code=201,
             summary="Арендатор передаёт показание (предыдущее считается автоматически)")
def create_reading(
    data: ReadingCreate, db: Session = Depends(get_db), user: AppUser = Depends(require_roles(Role.TENANT)),
):
    r = _create_reading(db, data, user)
    db.commit()
    return reading_out(r)


@router.post("/readings/batch", response_model=List[ReadingOut], status_code=201,
             summary="Пакетная передача показаний по всем приборам")
def create_readings_batch(
    data: ReadingBatchIn, db: Session = Depends(get_db), user: AppUser = Depends(require_roles(Role.TENANT)),
):
    rows = [_create_reading(db, item, user) for item in data.readings]
    db.commit()
    return [reading_out(r) for r in rows]


def _get_pending(db: Session, reading_id: int) -> MeterReading:
    r = db.get(MeterReading, reading_id)
    if r is None:
        raise HTTPException(404, "Показание не найдено")
    if r.status != ReadingStatus.PENDING:
        raise HTTPException(409, "Показание уже обработано")
    return r


@router.post("/readings/{reading_id}/accept", response_model=ReadingOut, summary="Принять показание")
def accept_reading(reading_id: int, db: Session = Depends(get_db), user: AppUser = Depends(MANAGER)):
    r = _get_pending(db, reading_id)
    r.status, r.rejection_reason = ReadingStatus.ACCEPTED, None
    r.reviewed_by, r.reviewed_at = user.id, datetime.now()
    db.commit()
    return reading_out(r)


@router.post("/readings/{reading_id}/reject", response_model=ReadingOut, summary="Отклонить с причиной")
def reject_reading(
    reading_id: int, data: RejectIn, db: Session = Depends(get_db), user: AppUser = Depends(MANAGER)
):
    r = _get_pending(db, reading_id)
    r.status, r.rejection_reason = ReadingStatus.REJECTED, data.reason
    r.reviewed_by, r.reviewed_at = user.id, datetime.now()
    db.commit()
    return reading_out(r)
