"""Сборка ответов в формате, который ждёт фронтенд."""
from typing import Dict, Optional
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.enums import (
    METER_UNITS, OPEN_CONTRACT_STATUSES, SERVICE_PACKAGE_NAMES, ContractStatus,
)
from app.models import Contract, Meter, MeterReading, Premises, ServiceRequest, Tenant


def file_url(file_id: Optional[int]) -> Optional[str]:
    return f"/api/files/{file_id}" if file_id else None


def f(x) -> Optional[float]:
    return None if x is None else float(x)


def open_contract_map(db: Session) -> Dict[int, int]:
    """premises_id -> id текущего неразорванного договора."""
    rows = db.execute(
        select(Contract.premises_id, Contract.id)
        .where(Contract.status.in_(OPEN_CONTRACT_STATUSES))
        .order_by(Contract.id)
    ).all()
    return {pid: cid for pid, cid in rows}


def premises_out(p: Premises, contract_id: Optional[int]) -> dict:
    return {
        "id": p.id,
        "complex": p.building.complex.name,
        "address": p.building.complex.address,
        "building": p.building.name,
        "number": p.number,
        "area": f(p.area),
        "ceiling_height": f(p.ceiling_height),
        "gate_height": f(p.gate_height),
        "floor_load": f(p.floor_load),
        "temp_mode": p.temp_mode,
        "target_temp_c": f(p.target_temp_c),
        "status": p.status,
        "contract": contract_id,
    }


def contract_out(c: Contract) -> dict:
    return {
        "id": c.id,
        "number": c.number,
        "premises_id": c.premises_id,
        "premises_number": c.premises.number if c.premises else None,
        "tenant_id": c.tenant_id,
        "tenant_name": c.tenant.name if c.tenant else None,
        "date_from": c.date_from,
        "date_to": c.date_to,
        "rate_rub_month": f(c.rate_rub_month),
        "status": c.status,
        "meeting_date": c.meeting_date,
        "signed_scan_file_id": c.signed_scan_file_id,
        "signed_scan_name": c.signed_scan.original_name if c.signed_scan else None,
        "service_package": c.service_package,
        "service_package_name": SERVICE_PACKAGE_NAMES[c.service_package],
        "terminated_at": c.terminated_at,
    }


def tenant_out(t: Tenant, past_only: bool = False) -> dict:
    contracts = sorted(t.contracts, key=lambda c: (c.date_from, c.id), reverse=True)
    if past_only:
        today = date.today()
        contracts = [
            c for c in contracts if c.status == ContractStatus.TERMINATED or c.date_to < today
        ]
    history = [
        {
            "premises_id": c.premises_id,
            "date_from": c.date_from,
            "date_to": c.terminated_at if c.status == ContractStatus.TERMINATED else None,
        }
        for c in sorted(t.contracts, key=lambda c: (c.date_from, c.id))
        if c.status in (ContractStatus.ACTIVE, ContractStatus.TERMINATED)
    ]
    return {
        "id": t.id, "name": t.name, "type": t.type, "inn": t.inn, "kpp": t.kpp,
        "legal_address": t.legal_address, "contact_name": t.contact_name, "phone": t.phone,
        "email": t.email, "reliability_status": t.reliability_status,
        "debt_amount": f(t.debt_amount),
        "rental_history": history,
        "contracts": [contract_out(c) for c in contracts],
    }


def meter_out(m: Meter) -> dict:
    return {
        "id": m.id, "premises_id": m.premises_id, "type": m.type,
        "serial_number": m.serial_number, "unit": METER_UNITS[m.type],
    }


def reading_out(r: MeterReading) -> dict:
    return {
        "id": r.id, "meter_id": r.meter_id, "date": r.date,
        "previous_value": f(r.previous_value), "current_value": f(r.current_value),
        "status": r.status, "rejection_reason": r.rejection_reason,
        "photo_url": file_url(r.photo_file_id), "tenant_id": r.tenant_id,
    }


def request_out(r: ServiceRequest) -> dict:
    return {
        "id": r.id, "premises_id": r.premises_id,
        "premises_number": r.premises.number if r.premises else None,
        "title": r.title, "description": r.description, "category": r.category,
        "urgency": r.urgency, "repair_cost": f(r.repair_cost), "status": r.status,
        "created_at": r.created_at, "closed_at": r.closed_at,
        "created_by_name": r.created_by_name, "photo_url": file_url(r.photo_file_id),
        "worker_id": r.worker_id, "result_photo_url": file_url(r.result_photo_file_id),
        "worker_comment": r.worker_comment, "quality_rating": r.quality_rating,
        "manager_comment": r.manager_comment,
    }
