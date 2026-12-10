from typing import Dict, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_roles
from app.enums import RequestStatus, Role
from app.models import AppUser, ServiceRequest, Worker
from app.schemas import WorkerCreate, WorkerOut, WorkerUpdate

router = APIRouter(prefix="/api/workers", tags=["workers"])
MANAGER = require_roles(Role.MANAGER)


def _stats(db: Session) -> Dict[int, dict]:
    open_statuses = (RequestStatus.NEW, RequestStatus.IN_PROGRESS, RequestStatus.CHECKING)
    rows = db.execute(
        select(
            ServiceRequest.worker_id,
            func.count().filter(ServiceRequest.status.in_(open_statuses)),
            func.count().filter(ServiceRequest.status == RequestStatus.COMPLETED),
            func.avg(ServiceRequest.quality_rating).filter(ServiceRequest.status == RequestStatus.COMPLETED),
        ).where(ServiceRequest.worker_id.is_not(None)).group_by(ServiceRequest.worker_id)
    ).all()
    return {
        wid: {"in_progress": a, "completed": b, "avg_rating": round(float(c), 2) if c is not None else 0.0}
        for wid, a, b, c in rows
    }


def worker_out(w: Worker, stats: Dict[int, dict]) -> dict:
    return {
        "id": w.id, "full_name": w.full_name, "specialty": w.specialty, "phone": w.phone,
        "is_active": w.is_active, **stats.get(w.id, {}),
    }


@router.get("", response_model=List[WorkerOut], summary="Исполнители со статистикой")
def list_workers(db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    stats = _stats(db)
    return [worker_out(w, stats) for w in db.scalars(select(Worker).order_by(Worker.id))]


@router.get("/me", response_model=WorkerOut, summary="Профиль текущего рабочего")
def my_profile(db: Session = Depends(get_db), user: AppUser = Depends(require_roles(Role.WORKER))):
    return worker_out(db.get(Worker, user.worker_id), _stats(db))


@router.post("", response_model=WorkerOut, status_code=201)
def create_worker(data: WorkerCreate, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)):
    w = Worker(**data.model_dump())
    db.add(w)
    db.commit()
    return worker_out(w, {})


@router.patch("/{worker_id}", response_model=WorkerOut)
def update_worker(
    worker_id: int, data: WorkerUpdate, db: Session = Depends(get_db), _: AppUser = Depends(MANAGER)
):
    w = db.get(Worker, worker_id)
    if w is None:
        raise HTTPException(404, "Исполнитель не найден")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(w, key, value)
    db.commit()
    return worker_out(w, _stats(db))
