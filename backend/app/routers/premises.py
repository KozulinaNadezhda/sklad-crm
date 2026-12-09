from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.enums import OPEN_CONTRACT_STATUSES, ContractStatus, PremisesStatus, Role, TempMode
from app.models import AppUser, Building, Complex, Contract, Premises
from app.schemas import PremisesCreate, PremisesOut, PremisesSummary, PremisesUpdate
from app.serializers import open_contract_map, premises_out

router = APIRouter(prefix="/api/premises", tags=["premises"])

MANAGER = require_roles(Role.MANAGER)


def _query():
    return select(Premises).options(joinedload(Premises.building).joinedload(Building.complex))


def _normalize_building(name: str) -> str:
    name = name.strip()
    return name if name.lower().startswith("корпус") else f"Корпус {name}"


def _get_or_404(db: Session, premises_id: int) -> Premises:
    p = db.scalar(_query().where(Premises.id == premises_id))
    if p is None:
        raise HTTPException(404, "Помещение не найдено")
    return p


def _tenant_premises_ids(db: Session, tenant_id: Optional[int]) -> List[int]:
    return list(db.scalars(
        select(Contract.premises_id).where(
            Contract.tenant_id == tenant_id, Contract.status.in_(OPEN_CONTRACT_STATUSES)
        )
    ))


@router.get("", response_model=List[PremisesOut], summary="Список помещений")
def list_premises(
    complex_name: Optional[str] = Query(None, alias="complex", description="Название комплекса"),
    building: Optional[str] = Query(None, description="Название корпуса, например «Корпус А»"),
    status: Optional[PremisesStatus] = None,
    temp_mode: Optional[TempMode] = None,
    number: Optional[str] = Query(None, description="Поиск по подстроке номера"),
    db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(Role.MANAGER, Role.TENANT)),
):
    q = _query().join(Premises.building).join(Building.complex).order_by(Premises.id)
    if user.role == Role.TENANT:
        q = q.where(Premises.id.in_(_tenant_premises_ids(db, user.tenant_id)))
    if complex_name:
        q = q.where(Complex.name == complex_name)
    if building:
        q = q.where(Building.name == _normalize_building(building))
    if status:
        q = q.where(Premises.status == status)
    if temp_mode:
        q = q.where(Premises.temp_mode == temp_mode)
    if number:
        q = q.where(Premises.number.ilike(f"%{number}%"))
    items = db.scalars(q).unique().all()
    contracts = open_contract_map(db)
    return [premises_out(p, contracts.get(p.id)) for p in items]


@router.get("/summary", response_model=PremisesSummary, summary="Сводка по статусам")
def summary(
    complex_name: Optional[str] = Query(None, alias="complex"),
    db: Session = Depends(get_db),
    _: AppUser = Depends(MANAGER),
):
    q = (
        select(Premises.status, func.count())
        .join(Premises.building).join(Building.complex).group_by(Premises.status)
    )
    if complex_name:
        q = q.where(Complex.name == complex_name)
    counts = {s: n for s, n in db.execute(q).all()}
    return {
        "total": sum(counts.values()),
        "free": counts.get(PremisesStatus.FREE, 0),
        "occupied": counts.get(PremisesStatus.OCCUPIED, 0),
        "repair": counts.get(PremisesStatus.REPAIR, 0),
        "emergency": counts.get(PremisesStatus.EMERGENCY, 0),
    }


@router.post("", response_model=PremisesOut, status_code=201, summary="Добавить помещение")
def create_premises(data: PremisesCreate, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    cx = db.scalar(select(Complex).where(Complex.name == data.complex.strip()))
    if cx is None:
        cx = Complex(name=data.complex.strip(), address=data.address)
        db.add(cx)
        db.flush()
    bname = _normalize_building(data.building)
    b = db.scalar(select(Building).where(Building.complex_id == cx.id, Building.name == bname))
    if b is None:
        b = Building(complex_id=cx.id, name=bname)
        db.add(b)
        db.flush()
    p = Premises(
        building_id=b.id, number=data.number.strip(), area=data.area,
        ceiling_height=data.ceiling_height, gate_height=data.gate_height,
        floor_load=data.floor_load, temp_mode=data.temp_mode, target_temp_c=data.target_temp_c,
        status=PremisesStatus.FREE,
    )
    db.add(p)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, f"Помещение {data.number} уже есть в {bname}")
    return premises_out(_get_or_404(db, p.id), None)


@router.get("/{premises_id}", response_model=PremisesOut, summary="Карточка помещения")
def get_premises(
    premises_id: int, db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(Role.MANAGER, Role.TENANT)),
):
    if user.role == Role.TENANT and premises_id not in _tenant_premises_ids(db, user.tenant_id):
        raise HTTPException(404, "Помещение не найдено")
    return premises_out(_get_or_404(db, premises_id), open_contract_map(db).get(premises_id))


@router.patch("/{premises_id}", response_model=PremisesOut, summary="Изменить паспорт / статус")
def update_premises(
    premises_id: int, data: PremisesUpdate, db: Session = Depends(get_db),
    _: AppUser = Depends(MANAGER),
):
    p = _get_or_404(db, premises_id)
    changes = data.model_dump(exclude_unset=True)
    address = changes.pop("address", None)
    if address is not None:
        p.building.complex.address = address
    new_status = changes.get("status")
    if new_status == PremisesStatus.FREE:
        active = db.scalar(select(Contract.id).where(
            Contract.premises_id == p.id, Contract.status == ContractStatus.ACTIVE))
        if active:
            raise HTTPException(409, "Нельзя освободить помещение с действующим договором")
    for key, value in changes.items():
        setattr(p, key, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Помещение с таким номером уже есть в этом корпусе")
    return premises_out(_get_or_404(db, p.id), open_contract_map(db).get(p.id))
