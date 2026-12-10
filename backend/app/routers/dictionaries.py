from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import get_current_user
from app.enums import (
    SERVICE_PACKAGE_NAMES, TEMP_MODE_LABELS, MeterType, PremisesStatus, Reliability, RequestCategory,
    RequestStatus, Specialty, TenantType, Urgency,
)
from app.models import AppUser, Complex

router = APIRouter(prefix="/api/dictionaries", tags=["dictionaries"])


@router.get("", summary="Справочники для фильтров и форм")
def dictionaries(db: Session = Depends(get_db), _: AppUser = Depends(get_current_user)):
    complexes = db.scalars(select(Complex).options(selectinload(Complex.buildings)).order_by(Complex.id))
    return {
        "complexes": [
            {"id": c.id, "name": c.name, "address": c.address,
             "buildings": [{"id": b.id, "name": b.name} for b in sorted(c.buildings, key=lambda b: b.name)]}
            for c in complexes
        ],
        "temp_modes": [{"value": k.value, "label": v} for k, v in TEMP_MODE_LABELS.items()],
        "service_packages": [{"value": k.value, "name": v} for k, v in SERVICE_PACKAGE_NAMES.items()],
        "premises_statuses": [e.value for e in PremisesStatus],
        "request_statuses": [e.value for e in RequestStatus],
        "request_categories": [e.value for e in RequestCategory],
        "urgencies": [e.value for e in Urgency],
        "meter_types": [e.value for e in MeterType],
        "worker_specialties": [e.value for e in Specialty],
        "tenant_types": [e.value for e in TenantType],
        "reliability_statuses": [e.value for e in Reliability],
    }
