from typing import Optional
import calendar
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import require_roles
from app.enums import (ContractStatus, PremisesStatus, RequestStatus, Role, Urgency, SERVICE_PACKAGE_NAMES)
from app.models import AppUser, Building, Complex, Contract, Premises, ServiceRequest
from app.schemas import PnLOut
from app.services.pdf import build_report_pdf

router = APIRouter(prefix="/api/finance", tags=["finance"])


@router.get("/pnl", response_model=PnLOut, summary="P&L за месяц: аренда по активным договорам минус ремонты")
def pnl(
    month: Optional[str] = Query(None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="ГГГГ-ММ, по умолчанию текущий"),
    complex_name: Optional[str] = Query(None, alias="complex", description="Ограничить одним комплексом"),
    db: Session = Depends(get_db),
    _: AppUser = Depends(require_roles(Role.MANAGER)),
):
    """Эквивалент в SQL:

    -- доход: активные договоры, действовавшие хотя бы день выбранного месяца
    SELECT COALESCE(SUM(rate_rub_month), 0) FROM contract
    WHERE status = 'active' AND date_from <= :last_day AND date_to >= :first_day;

    -- расходы: стоимость работ по заявкам месяца (дата закрытия, если нет, то создания)
    SELECT COALESCE(SUM(repair_cost), 0) FROM request
    WHERE repair_cost > 0 AND status <> 'Отменена'
      AND COALESCE(closed_at, created_at) >= :first_day
      AND COALESCE(closed_at, created_at) <  :first_day_of_next_month;
    """
    today = date.today()
    year, mon = (int(x) for x in month.split("-")) if month else (today.year, today.month)
    first = date(year, mon, 1)
    last = date(year, mon, calendar.monthrange(year, mon)[1])
    nxt = date(year + (mon == 12), mon % 12 + 1, 1)

    contracts_q = (
        select(func.coalesce(func.sum(Contract.rate_rub_month), 0), func.count())
        .where(Contract.status == ContractStatus.ACTIVE, Contract.date_from <= last, Contract.date_to >= first)
    )
    requests_q = (
        select(func.coalesce(func.sum(ServiceRequest.repair_cost), 0), func.count())
        .where(
            ServiceRequest.repair_cost > 0,
            ServiceRequest.status != RequestStatus.CANCELLED,
            func.coalesce(ServiceRequest.closed_at, ServiceRequest.created_at) >= datetime.combine(first, datetime.min.time()),
            func.coalesce(ServiceRequest.closed_at, ServiceRequest.created_at) < datetime.combine(nxt, datetime.min.time()),
        )
    )
    if complex_name:
        contracts_q = (contracts_q.join(Premises, Contract.premises_id == Premises.id)
                       .join(Building).join(Complex).where(Complex.name == complex_name))
        requests_q = (requests_q.join(Premises, ServiceRequest.premises_id == Premises.id)
                      .join(Building).join(Complex).where(Complex.name == complex_name))

    income, n_contracts = db.execute(contracts_q).one()
    expenses, n_requests = db.execute(requests_q).one()
    income, expenses = float(income), float(expenses)
    return {
        "month": f"{year:04d}-{mon:02d}", "complex": complex_name, "income": income,
        "expenses": expenses, "profit": income - expenses,
        "active_contracts": n_contracts, "paid_requests": n_requests,
    }



@router.get("/report/pdf", summary="Скачать сводный PDF-отчёт")
def report_pdf(
    month: Optional[str] = Query(None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="ГГГГ-ММ, по умолчанию текущий месяц"),
    complex_name: Optional[str] = Query(None, alias="complex", description="Ограничить одним комплексом"),
    db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(Role.MANAGER)),
):
    """Сводный отчёт по структуре docs/templates/report_template.md."""
    today = date.today()
    year, mon = (int(x) for x in month.split("-")) if month else (today.year, today.month)
    first = date(year, mon, 1)
    last = date(year, mon, calendar.monthrange(year, mon)[1])
    next_month = date(year + (mon == 12), mon % 12 + 1, 1)
    start_dt = datetime.combine(first, datetime.min.time())
    end_dt = datetime.combine(next_month, datetime.min.time())

    premises_q = (
        select(Premises)
        .join(Building, Premises.building_id == Building.id)
        .join(Complex, Building.complex_id == Complex.id)
        .options(joinedload(Premises.building).joinedload(Building.complex))
        .order_by(Complex.name, Building.name, Premises.number)
    )
    if complex_name:
        premises_q = premises_q.where(Complex.name == complex_name)
    premises = list(db.scalars(premises_q).unique())
    if complex_name and not premises:
        exists = db.scalar(select(Complex.id).where(Complex.name == complex_name))
        if exists is None:
            raise HTTPException(404, "Комплекс не найден")

    ids = [p.id for p in premises]
    contracts_q = (
        select(Contract)
        .where(
            Contract.premises_id.in_(ids) if ids else False,
            Contract.status == ContractStatus.ACTIVE,
            Contract.date_from <= last,
            Contract.date_to >= first,
        )
        .options(joinedload(Contract.tenant))
        .order_by(Contract.date_from.desc(), Contract.id.desc())
    )
    active_contracts = list(db.scalars(contracts_q).unique())
    contract_by_premises = {}
    for contract in active_contracts:
        contract_by_premises.setdefault(contract.premises_id, contract)

    total_count = len(premises)
    total_area = sum(float(p.area) for p in premises)
    occupied_count = sum(p.status == PremisesStatus.OCCUPIED for p in premises)
    free_count = sum(p.status == PremisesStatus.FREE for p in premises)
    repair_count = sum(p.status == PremisesStatus.REPAIR for p in premises)
    occupancy_percent = round(occupied_count * 100 / total_count, 1) if total_count else 0

    premises_rows = []
    for p in premises:
        contract = contract_by_premises.get(p.id)
        premises_rows.append({
            "number": p.number,
            "building": p.building.name,
            "area_m2": f"{float(p.area):g}",
            "status": p.status.value,
            "tenant_name": contract.tenant.name if contract else "—",
            "package": SERVICE_PACKAGE_NAMES.get(contract.service_package, "—") if contract else "—",
            "rate": _format_money(contract.rate_rub_month) if contract else "—",
        })

    contracts_sum_q = (
        select(func.coalesce(func.sum(Contract.rate_rub_month), 0))
        .where(Contract.status == ContractStatus.ACTIVE, Contract.date_from <= last, Contract.date_to >= first)
    )
    if complex_name:
        contracts_sum_q = (contracts_sum_q.join(Premises, Contract.premises_id == Premises.id)
                           .join(Building).join(Complex).where(Complex.name == complex_name))

    income = float(db.scalar(contracts_sum_q) or 0)
    expenses_q = (
        select(func.coalesce(func.sum(ServiceRequest.repair_cost), 0))
        .select_from(ServiceRequest)
        .join(Premises, ServiceRequest.premises_id == Premises.id)
        .join(Building, Premises.building_id == Building.id)
        .join(Complex, Building.complex_id == Complex.id)
        .where(
            ServiceRequest.repair_cost > 0,
            ServiceRequest.status != RequestStatus.CANCELLED,
            func.coalesce(ServiceRequest.closed_at, ServiceRequest.created_at) >= start_dt,
            func.coalesce(ServiceRequest.closed_at, ServiceRequest.created_at) < end_dt,
        )
    )
    if complex_name:
        expenses_q = expenses_q.where(Complex.name == complex_name)
    expenses = float(db.scalar(expenses_q) or 0)

    req_q = (
        select(
            func.count(),
            func.count().filter(ServiceRequest.status == RequestStatus.COMPLETED),
            func.count().filter(ServiceRequest.status == RequestStatus.IN_PROGRESS),
            func.count().filter(ServiceRequest.urgency == Urgency.EMERGENCY),
            func.avg(ServiceRequest.quality_rating),
        )
        .select_from(ServiceRequest)
        .join(Premises, ServiceRequest.premises_id == Premises.id)
        .join(Building, Premises.building_id == Building.id)
        .join(Complex, Building.complex_id == Complex.id)
        .where(
            func.coalesce(ServiceRequest.closed_at, ServiceRequest.created_at) >= start_dt,
            func.coalesce(ServiceRequest.closed_at, ServiceRequest.created_at) < end_dt,
        )
    )
    if complex_name:
        req_q = req_q.where(Complex.name == complex_name)
    req_total, req_done, req_in_progress, req_emergency, avg_rating = db.execute(req_q).one()

    report = {
        "generated_at": datetime.now().strftime("%d.%m.%Y %H:%M"),
        "period": f"{year:04d}-{mon:02d}",
        "complex_name": complex_name or "Все комплексы",
        "stats": {
            "total_count": total_count, "total_area": total_area,
            "occupied_count": occupied_count, "occupancy_percent": occupancy_percent,
            "free_count": free_count, "repair_count": repair_count,
        },
        "pnl": {"income": income, "expenses": expenses, "profit": income - expenses},
        "premises_rows": premises_rows,
        "req": {
            "total": req_total, "done": req_done, "in_progress": req_in_progress,
            "emergency_count": req_emergency,
            "avg_rating": round(float(avg_rating), 2) if avg_rating is not None else 0,
        },
        "manager_name": user.full_name,
    }
    pdf = build_report_pdf(report)
    filename = f"sklad-report-{year:04d}-{mon:02d}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _format_money(value) -> str:
    return f"{float(value):,.0f}".replace(",", " ")
