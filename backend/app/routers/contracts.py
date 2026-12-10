from typing import List, Optional
from datetime import date, datetime

from fastapi import APIRouter, Depends, File as FormFile, HTTPException, Response, UploadFile
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import get_current_user, get_current_user_or_query_token, require_roles
from app.enums import OPEN_CONTRACT_STATUSES, ContractStatus, PremisesStatus, Role
from app.models import AppUser, Building, Contract, Meter, Premises, Tenant
from app.schemas import ContractCreate, ContractOut, MeetingIn
from app.serializers import contract_out
from app.services.files import save_upload
from app.services.pdf import build_contract_pdf

router = APIRouter(prefix="/api/contracts", tags=["contracts"])
MANAGER = require_roles(Role.MANAGER)


def _load(db: Session, contract_id: int) -> Contract:
    c = db.scalar(
        select(Contract).where(Contract.id == contract_id).options(
            joinedload(Contract.premises).joinedload(Premises.building).joinedload(Building.complex),
            joinedload(Contract.tenant),
            joinedload(Contract.signed_scan),
        )
    )
    if c is None:
        raise HTTPException(404, "Договор не найден")
    return c


def _check_access(c: Contract, user: AppUser) -> None:
    if user.role == Role.MANAGER:
        return
    if user.role == Role.TENANT and c.tenant_id == user.tenant_id:
        return
    raise HTTPException(404, "Договор не найден")


def _next_number(db: Session, year: int) -> str:
    n = db.scalar(select(func.count()).select_from(Contract).where(Contract.number.like(f"Д-{year}/%"))) or 0
    while True:
        n += 1
        number = f"Д-{year}/{n:02d}"
        if not db.scalar(select(Contract.id).where(Contract.number == number)):
            return number


@router.get("", response_model=List[ContractOut])
def list_contracts(
    status: Optional[ContractStatus] = None,
    tenant_id: Optional[int] = None,
    premises_id: Optional[int] = None,
    db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(Role.MANAGER, Role.TENANT)),
):
    q = select(Contract).options(
        joinedload(Contract.premises), joinedload(Contract.tenant), joinedload(Contract.signed_scan)
    ).order_by(Contract.id)
    if user.role == Role.TENANT:
        tenant_id = user.tenant_id
    if tenant_id:
        q = q.where(Contract.tenant_id == tenant_id)
    if premises_id:
        q = q.where(Contract.premises_id == premises_id)
    if status:
        q = q.where(Contract.status == status)
    return [contract_out(c) for c in db.scalars(q).unique()]


@router.get("/{contract_id}", response_model=ContractOut)
def get_contract(
    contract_id: int, db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(Role.MANAGER, Role.TENANT)),
):
    c = _load(db, contract_id)
    _check_access(c, user)
    return contract_out(c)


@router.post("", response_model=ContractOut, status_code=201, summary="Создать договор (черновик)")
def create_contract(data: ContractCreate, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    if data.date_to <= data.date_from:
        raise HTTPException(422, "Дата окончания должна быть позже даты начала")
    if db.get(Premises, data.premises_id) is None:
        raise HTTPException(404, "Помещение не найдено")
    if db.get(Tenant, data.tenant_id) is None:
        raise HTTPException(404, "Арендатор не найден")
    busy = db.scalar(select(Contract.id).where(
        Contract.premises_id == data.premises_id, Contract.status.in_(OPEN_CONTRACT_STATUSES)))
    if busy:
        raise HTTPException(409, "У помещения уже есть неразорванный договор")

    c = Contract(
        number=data.number or _next_number(db, data.date_from.year),
        premises_id=data.premises_id, tenant_id=data.tenant_id, date_from=data.date_from,
        date_to=data.date_to, rate_rub_month=data.rate_rub_month,
        service_package=data.service_package, status=ContractStatus.DRAFT,
    )
    db.add(c)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Номер договора занят или даты пересекаются с другим договором")
    return contract_out(_load(db, c.id))


@router.post("/{contract_id}/schedule-meeting", response_model=ContractOut,
             summary="Назначить очную встречу для подписания")
def schedule_meeting(
    contract_id: int, data: MeetingIn, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)
):
    c = _load(db, contract_id)
    if c.status not in (ContractStatus.DRAFT, ContractStatus.SIGNING_SCHEDULED):
        raise HTTPException(409, "Встречу можно назначить только для черновика")
    c.meeting_date = data.meeting_date
    c.status = ContractStatus.SIGNING_SCHEDULED
    db.commit()
    return contract_out(c)


@router.post("/{contract_id}/scan", response_model=ContractOut, summary="Загрузить скан подписанного договора")
def upload_scan(
    contract_id: int, file: UploadFile = FormFile(...), db: Session = Depends(get_db),
    user: AppUser = Depends(MANAGER),
):
    c = _load(db, contract_id)
    if c.status == ContractStatus.TERMINATED:
        raise HTTPException(409, "Договор расторгнут")
    row = save_upload(db, file, user)
    c.signed_scan = row
    db.commit()
    return contract_out(c)


@router.post("/{contract_id}/activate", response_model=ContractOut,
             summary="Активировать договор (нужны встреча и скан)")
def activate(contract_id: int, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    c = _load(db, contract_id)
    if c.status != ContractStatus.SIGNING_SCHEDULED:
        raise HTTPException(409, "Сначала назначьте встречу для подписания")
    if not c.signed_scan_file_id:
        raise HTTPException(409, "Загрузите скан подписанного договора")
    c.status = ContractStatus.ACTIVE
    c.premises.status = PremisesStatus.OCCUPIED
    db.commit()
    return contract_out(c)


@router.post("/{contract_id}/terminate", response_model=ContractOut, summary="Расторгнуть договор")
def terminate(contract_id: int, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    c = _load(db, contract_id)
    if c.status == ContractStatus.TERMINATED:
        raise HTTPException(409, "Договор уже расторгнут")
    c.status = ContractStatus.TERMINATED
    c.terminated_at = date.today()
    if c.premises.status == PremisesStatus.OCCUPIED:
        c.premises.status = PremisesStatus.FREE
    db.commit()
    return contract_out(c)


@router.get("/{contract_id}/pdf", summary="PDF договора")
def contract_pdf(
    contract_id: int, db: Session = Depends(get_db),
    user: AppUser = Depends(get_current_user_or_query_token),
):
    if user.role not in (Role.MANAGER, Role.TENANT):
        raise HTTPException(403, "Недостаточно прав")
    c = _load(db, contract_id)
    _check_access(c, user)
    meters = list(db.scalars(select(Meter).where(Meter.premises_id == c.premises_id).order_by(Meter.id)))
    pdf = build_contract_pdf(c, meters)
    safe_name = c.number.replace("/", "-").encode("ascii", "ignore").decode() or str(c.id)
    return Response(
        pdf, media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="contract-{c.id}-{safe_name}.pdf"'},
    )
