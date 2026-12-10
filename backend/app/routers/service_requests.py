from typing import List, Optional
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.enums import OPEN_CONTRACT_STATUSES, RequestCategory, RequestStatus, Role, Urgency
from app.models import AppUser, Contract, File, ServiceRequest, Worker
from app.schemas import (
    AssignIn, CostIn, RequestCreate, RequestOut, ReviewIn, SubmitResultIn,
)
from app.serializers import request_out

router = APIRouter(prefix="/api/requests", tags=["requests"])
MANAGER = require_roles(Role.MANAGER)
WORKER = require_roles(Role.WORKER)


def _load(db: Session, request_id: int) -> ServiceRequest:
    r = db.scalar(select(ServiceRequest).where(ServiceRequest.id == request_id)
                  .options(joinedload(ServiceRequest.premises)))
    if r is None:
        raise HTTPException(404, "Заявка не найдена")
    return r


def _tenant_premises_ids(db: Session, tenant_id: Optional[int]) -> List[int]:
    return list(db.scalars(select(Contract.premises_id).where(
        Contract.tenant_id == tenant_id, Contract.status.in_(OPEN_CONTRACT_STATUSES))))


def _ensure_file(db: Session, file_id: Optional[int]) -> None:
    if file_id and db.get(File, file_id) is None:
        raise HTTPException(404, f"Файл {file_id} не найден, сначала загрузите его через POST /api/files")


def _ensure_worker(db: Session, worker_id: int) -> Worker:
    w = db.get(Worker, worker_id)
    if w is None or not w.is_active:
        raise HTTPException(404, "Исполнитель не найден или не работает")
    return w


@router.get("", response_model=List[RequestOut], summary="Заявки (менеджер: все, арендатор: свои, рабочий: назначенные и свободные)")
def list_requests(
    status: Optional[RequestStatus] = None,
    urgency: Optional[Urgency] = None,
    category: Optional[RequestCategory] = None,
    premises_id: Optional[int] = None,
    worker_id: Optional[int] = None,
    db: Session = Depends(get_db),
    user: AppUser = Depends(get_current_user),
):
    q = select(ServiceRequest).options(joinedload(ServiceRequest.premises)).order_by(
        ServiceRequest.created_at.desc(), ServiceRequest.id.desc())
    if user.role == Role.TENANT:
        q = q.where(ServiceRequest.premises_id.in_(_tenant_premises_ids(db, user.tenant_id)))
    elif user.role == Role.WORKER:
        q = q.where(
            (ServiceRequest.worker_id == user.worker_id)
            | ((ServiceRequest.worker_id.is_(None)) & (ServiceRequest.status == RequestStatus.NEW))
        )
    elif worker_id:
        q = q.where(ServiceRequest.worker_id == worker_id)
    if status:
        q = q.where(ServiceRequest.status == status)
    if urgency:
        q = q.where(ServiceRequest.urgency == urgency)
    if category:
        q = q.where(ServiceRequest.category == category)
    if premises_id:
        q = q.where(ServiceRequest.premises_id == premises_id)
    return [request_out(r) for r in db.scalars(q).unique()]


@router.post("", response_model=RequestOut, status_code=201, summary="Создать заявку")
def create_request(
    data: RequestCreate, db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(Role.MANAGER, Role.TENANT)),
):
    if user.role == Role.TENANT and data.premises_id not in _tenant_premises_ids(db, user.tenant_id):
        raise HTTPException(403, "Это не ваше помещение")
    _ensure_file(db, data.photo_file_id)
    status = RequestStatus.NEW
    worker_id = None
    if data.worker_id is not None:
        if user.role != Role.MANAGER:
            raise HTTPException(403, "Назначать исполнителя может только управляющий")
        worker_id = _ensure_worker(db, data.worker_id).id
        status = RequestStatus.IN_PROGRESS
    r = ServiceRequest(
        premises_id=data.premises_id, title=data.title, description=data.description,
        category=data.category, urgency=data.urgency, photo_file_id=data.photo_file_id,
        created_by=user.id, created_by_name=user.full_name, status=status, worker_id=worker_id,
    )
    db.add(r)
    db.commit()
    return request_out(_load(db, r.id))


@router.get("/{request_id}", response_model=RequestOut)
def get_request(request_id: int, db: Session = Depends(get_db), user: AppUser = Depends(get_current_user)):
    r = _load(db, request_id)
    if user.role == Role.TENANT and r.premises_id not in _tenant_premises_ids(db, user.tenant_id):
        raise HTTPException(404, "Заявка не найдена")
    if user.role == Role.WORKER and r.worker_id not in (None, user.worker_id):
        raise HTTPException(404, "Заявка не найдена")
    return request_out(r)


@router.post("/{request_id}/assign", response_model=RequestOut, summary="Назначить исполнителя")
def assign(request_id: int, data: AssignIn, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    r = _load(db, request_id)
    if r.status in (RequestStatus.COMPLETED, RequestStatus.CANCELLED):
        raise HTTPException(409, "Заявка уже закрыта")
    r.worker_id = _ensure_worker(db, data.worker_id).id
    r.status = RequestStatus.IN_PROGRESS
    db.commit()
    return request_out(r)


@router.post("/{request_id}/take", response_model=RequestOut, summary="Рабочий берёт заявку в работу")
def take(request_id: int, db: Session = Depends(get_db), user: AppUser = Depends(WORKER)):
    r = _load(db, request_id)
    if r.worker_id not in (None, user.worker_id):
        raise HTTPException(409, "Заявка уже назначена другому исполнителю")
    if r.status not in (RequestStatus.NEW, RequestStatus.IN_PROGRESS):
        raise HTTPException(409, "Заявку нельзя взять в этом статусе")
    r.worker_id = user.worker_id
    r.status = RequestStatus.IN_PROGRESS
    db.commit()
    return request_out(r)


@router.post("/{request_id}/submit", response_model=RequestOut,
             summary="Рабочий сдаёт работу: фото «после» и комментарий")
def submit(
    request_id: int, data: SubmitResultIn, db: Session = Depends(get_db), user: AppUser = Depends(WORKER)
):
    r = _load(db, request_id)
    if r.worker_id != user.worker_id:
        raise HTTPException(403, "Заявка назначена не вам")
    if r.status != RequestStatus.IN_PROGRESS:
        raise HTTPException(409, "Сдать можно только заявку «В работе»")
    _ensure_file(db, data.result_photo_file_id)
    r.result_photo_file_id = data.result_photo_file_id
    r.worker_comment = data.worker_comment
    r.status = RequestStatus.CHECKING
    db.commit()
    return request_out(r)


@router.post("/{request_id}/review", response_model=RequestOut,
             summary="Приёмка управляющим: принять (с оценкой 1-5 и стоимостью) или вернуть в работу")
def review(request_id: int, data: ReviewIn, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    r = _load(db, request_id)
    if r.status != RequestStatus.CHECKING:
        raise HTTPException(409, "Принимать можно только заявки «На проверке»")
    r.manager_comment = data.manager_comment
    if data.approved:
        if data.quality_rating is None:
            raise HTTPException(422, "Укажите оценку качества (1-5)")
        r.quality_rating = data.quality_rating
        if data.repair_cost is not None:
            r.repair_cost = data.repair_cost
        r.status = RequestStatus.COMPLETED
        r.closed_at = datetime.now()
    else:
        r.status = RequestStatus.IN_PROGRESS
    db.commit()
    return request_out(r)


@router.patch("/{request_id}/cost", response_model=RequestOut, summary="Ручной ввод стоимости работ")
def set_cost(request_id: int, data: CostIn, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    r = _load(db, request_id)
    r.repair_cost = data.repair_cost
    db.commit()
    return request_out(r)


@router.post("/{request_id}/complete", response_model=RequestOut,
             summary="Закрыть заявку напрямую (без цепочки рабочий → проверка)")
def complete(request_id: int, data: CostIn, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    r = _load(db, request_id)
    if r.status in (RequestStatus.COMPLETED, RequestStatus.CANCELLED):
        raise HTTPException(409, "Заявка уже закрыта")
    r.repair_cost = data.repair_cost
    r.status = RequestStatus.COMPLETED
    r.closed_at = datetime.now()
    db.commit()
    return request_out(r)


@router.post("/{request_id}/cancel", response_model=RequestOut, summary="Отменить заявку")
def cancel(
    request_id: int, db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(Role.MANAGER, Role.TENANT)),
):
    r = _load(db, request_id)
    if user.role == Role.TENANT and r.premises_id not in _tenant_premises_ids(db, user.tenant_id):
        raise HTTPException(404, "Заявка не найдена")
    if r.status in (RequestStatus.COMPLETED, RequestStatus.CANCELLED):
        raise HTTPException(409, "Заявка уже закрыта")
    r.status = RequestStatus.CANCELLED
    r.closed_at = datetime.now()
    db.commit()
    return request_out(r)
