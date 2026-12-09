"""Загрузка тестовых данных из Excel (лист за листом: Комплексы, Помещения, Арендаторы, Договоры,
Счетчики, Заявки, Сотрудники).

Запуск из папки backend:
    python -m app.import_xlsx tests/Testovye_dannye.xlsx --reset

--reset  пересоздать все таблицы перед загрузкой (иначе загрузка отменится, если в БД уже есть данные)
--requests-date ГГГГ-ММ-ДД  дата создания заявок (по умолчанию сегодня); от неё зависит месяц в P&L

Данные пишутся напрямую в БД, минуя API: поэтому «Действующие» договоры создаются без скана
(через API активация требует скан). id из Excel сохраняются, чтобы ссылки между листами совпали.
Грязные значения (пробелы в конце, «-» вместо пустого, русские статусы) нормализуются, см. словари ниже.
"""
from __future__ import annotations

from typing import Dict, List, Optional, Tuple
import argparse
from datetime import date, datetime, time
from pathlib import Path

import openpyxl
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine, init_db
from app.enums import (
    ContractStatus, MeterType, PremisesStatus, Reliability, ReadingStatus, RequestCategory,
    RequestStatus, Role, SERVICE_PACKAGE_NAMES, ServicePackage, Specialty, TempMode, TenantType, Urgency,
)
from app.models import (
    AppUser, Building, Complex, Contract, Meter, MeterReading, Premises, ServiceRequest, Tenant, Worker,
)
from app.security import hash_password

TEMP_MODES = {"теплый": TempMode.STANDARD, "тёплый": TempMode.STANDARD, "отапливаемый": TempMode.STANDARD,
              "холодный": TempMode.COOL, "холодильный": TempMode.COOL, "морозильный": TempMode.FREEZER}
CONTRACT_STATUSES = {"черновик": ContractStatus.DRAFT, "назначена встреча": ContractStatus.SIGNING_SCHEDULED,
                     "действует": ContractStatus.ACTIVE, "завершен": ContractStatus.TERMINATED,
                     "завершён": ContractStatus.TERMINATED, "расторгнут": ContractStatus.TERMINATED}
RELIABILITY = {"надежный": Reliability.TRUSTED, "надёжный": Reliability.TRUSTED,
               "благонадежный": Reliability.TRUSTED, "с задержкой": Reliability.DELAYED,
               "есть задержки": Reliability.DELAYED, "в черном списке": Reliability.BLACKLIST,
               "в чёрном списке": Reliability.BLACKLIST}
PREMISES_STATUSES = {"свободен": PremisesStatus.FREE, "занят": PremisesStatus.OCCUPIED,
                     "ремонт": PremisesStatus.REPAIR, "аварийное": PremisesStatus.EMERGENCY}
METER_TYPES = {"электричество": MeterType.ELECTRICITY, "вода": MeterType.WATER, "отопление": MeterType.HEATING}
REQUEST_STATUSES = {"новая": RequestStatus.NEW, "в работе": RequestStatus.IN_PROGRESS,
                    "на проверке": RequestStatus.CHECKING, "выполнено": RequestStatus.COMPLETED,
                    "отменена": RequestStatus.CANCELLED}
URGENCIES = {"аварийная": Urgency.EMERGENCY, "срочная": Urgency.URGENT, "плановая": Urgency.PLANNED}
REQUEST_CATEGORIES = {item.value.lower(): item for item in RequestCategory}
SERVICE_PACKAGES = {label.lower(): package for package, label in SERVICE_PACKAGE_NAMES.items()}
SPECIALTIES = {item.value.lower(): item for item in Specialty}
# Дополнительные названия из Excel, которые отличаются от значений enum в API.
SPECIALTIES.update({
    "специалист клининга": Specialty.CLEANING,
    "техник по воротам": Specialty.GATES,
})

EMPTY = {"", "-", "–", "—", "none", "null"}


class ImportErrorWithRow(ValueError):
    pass


def clean(v):
    """Обрезает пробелы и табы, превращает '-' и пустые строки в None."""
    if isinstance(v, str):
        v = v.strip()
        return None if v.lower() in EMPTY else v
    return v


def lookup(mapping: dict, value, field: str, sheet: str, row_id):
    key = str(clean(value) or "").lower()
    if key not in mapping:
        raise ImportErrorWithRow(f"Лист «{sheet}», id={row_id}: неизвестное значение {field} = {value!r}. "
                                 f"Допустимо: {', '.join(sorted(mapping))}")
    return mapping[key]


def num(v):
    v = clean(v)
    if v is None:
        return None
    return float(str(v).replace("+", "").replace(",", ".").replace(" ", ""))


def to_date(v) -> Optional[date]:
    v = clean(v)
    if v is None:
        return None
    return v.date() if isinstance(v, datetime) else v


def read_sheets(path: Path) -> Dict[str, List[dict]]:
    wb = openpyxl.load_workbook(path, data_only=True)
    sheets = {}
    for ws in wb:
        raw = [r for r in ws.iter_rows(values_only=True) if any(c is not None for c in r)]
        if not raw:
            continue
        header = [str(h).strip() if h is not None else None for h in raw[0]]
        sheets[ws.title.strip()] = [
            {h: clean(v) for h, v in zip(header, r) if h} for r in raw[1:]
        ]
    return sheets


def _reset_sequences(db: Session) -> None:
    for table in ("complex", "building", "premises", "tenant", "contract", "meter", "meter_reading",
                  "request", "worker", "app_user", "file"):
        db.execute(text(
            f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), COALESCE((SELECT MAX(id) FROM {table}), 1), "
            f"(SELECT COUNT(*) FROM {table}) > 0)"
        ))


def load(path: Path, *, reset: bool = False, requests_date: Optional[date] = None) -> Dict[str, int]:
    sheets = read_sheets(path)
    missing = {"Комплексы", "Помещения", "Арендаторы", "Договоры", "Счетчики", "Заявки"} - set(sheets)
    if missing:
        raise ImportErrorWithRow(f"В файле нет листов: {', '.join(sorted(missing))}")

    if reset:
        Base.metadata.drop_all(engine)
    init_db()
    db = SessionLocal()
    try:
        if db.scalar(select(Complex.id).limit(1)):
            raise ImportErrorWithRow("В БД уже есть данные. Запустите с --reset, чтобы пересоздать таблицы.")

        for r in sheets["Комплексы"]:
            db.add(Complex(id=int(r["id"]), name=r["name"], address=r.get("address")))
        db.flush()

        buildings: Dict[Tuple[int, str], Building] = {}
        for r in sheets["Помещения"]:
            key = (int(r["complex_id"]), r["building"])
            if key not in buildings:
                buildings[key] = Building(complex_id=key[0], name=r["building"])
                db.add(buildings[key])
                db.flush()
            db.add(Premises(
                id=int(r["id"]), building_id=buildings[key].id, number=r["number"],
                area=num(r["area_m2"]), ceiling_height=num(r["ceiling_height_m"]),
                gate_height=num(r["gate_height_m"]), floor_load=num(r["floor_load_t_m2"]),
                temp_mode=lookup(TEMP_MODES, r["temp_mode"], "temp_mode", "Помещения", r["id"]),
                target_temp_c=num(r.get("target_temp_c")),
                status=lookup(PREMISES_STATUSES, r["status"], "status", "Помещения", r["id"]),
            ))

        for r in sheets["Арендаторы"]:
            db.add(Tenant(
                id=int(r["id"]), name=r["name"], type=TenantType(r["type"]), inn=str(r["inn"]) if r.get("inn") else None,
                kpp=str(r["kpp"]) if r.get("kpp") else None, legal_address=r.get("legal_address"),
                contact_name=r.get("contact_name"), phone=r.get("phone"), email=r.get("email"),
                reliability_status=lookup(RELIABILITY, r["reliability_status"], "reliability_status", "Арендаторы", r["id"]),
                debt_amount=num(r.get("debt_amount")) or 0,
            ))
        db.flush()

        for r in sheets["Договоры"]:
            status = lookup(CONTRACT_STATUSES, r["status"], "status", "Договоры", r["id"])
            meeting = to_date(r.get("meeting_date"))
            date_to = to_date(r["date_to"])
            db.add(Contract(
                id=int(r["id"]), number=r["number"], premises_id=int(r["premises_id"]), tenant_id=int(r["tenant_id"]),
                date_from=to_date(r["date_from"]), date_to=date_to, rate_rub_month=num(r["rate_rub_month"]),
                status=status, meeting_date=datetime.combine(meeting, time(10, 0)) if meeting else None,
                service_package=lookup(
                    SERVICE_PACKAGES,
                    r.get("service_package") or SERVICE_PACKAGE_NAMES[ServicePackage.BASIC],
                    "service_package", "Договоры", r["id"],
                ),
                # в Excel нет даты расторжения: считаем, что «Завершен» значит «истёк срок»
                terminated_at=date_to if status == ContractStatus.TERMINATED else None,
            ))

        # Сотрудники — отдельный лист новой версии Excel. Старый файл без листа
        # остаётся совместимым: для тестового worker-login создаём одного рабочего.
        imported_workers = []
        if "Сотрудники" in sheets:
            for r in sheets["Сотрудники"]:
                specialty = lookup(SPECIALTIES, r["specialty"], "specialty", "Сотрудники", r["id"])
                worker = Worker(
                    id=int(r["id"]), full_name=r["full_name"], specialty=specialty,
                    phone=r.get("phone"), is_active=True,
                )
                db.add(worker)
                imported_workers.append(worker)
            db.flush()

        today = date.today()
        for r in sheets["Счетчики"]:
            m = Meter(id=int(r["id"]), premises_id=int(r["premises_id"]),
                      type=lookup(METER_TYPES, r["type"], "type", "Счетчики", r["id"]),
                      serial_number=r["serial_number"])
            db.add(m)
            db.flush()
            # prev_value из Excel = последнее принятое показание: от него считается previous_value арендатора
            base = num(r.get("prev_value")) or 0
            db.add(MeterReading(meter_id=m.id, date=today, previous_value=base, current_value=base,
                                status=ReadingStatus.ACCEPTED))

        created = datetime.combine(requests_date or today, time(10, 0))
        for r in sheets["Заявки"]:
            status = lookup(REQUEST_STATUSES, r["status"], "status", "Заявки", r["id"])
            category_value = r.get("category") or RequestCategory.REPAIR.value
            category = lookup(REQUEST_CATEGORIES, category_value, "category", "Заявки", r["id"])
            worker_id = int(r["worker_id"]) if r.get("worker_id") is not None else None
            if worker_id is not None and db.get(Worker, worker_id) is None:
                raise ImportErrorWithRow(
                    f"Лист «Заявки», id={r['id']}: сотрудник worker_id={worker_id} не найден на листе «Сотрудники»."
                )
            rating_value = num(r.get("quality_rating"))
            quality_rating = int(rating_value) if rating_value is not None else None
            if quality_rating is not None and (quality_rating != rating_value or not 1 <= quality_rating <= 5):
                raise ImportErrorWithRow(
                    f"Лист «Заявки», id={r['id']}: quality_rating должен быть целым числом от 1 до 5."
                )
            db.add(ServiceRequest(
                id=int(r["id"]), premises_id=int(r["premises_id"]), title=r["title"], description=r.get("description"),
                urgency=lookup(URGENCIES, r["urgency"], "urgency", "Заявки", r["id"]),
                repair_cost=num(r.get("repair_cost")), status=status, category=category,
                worker_id=worker_id, quality_rating=quality_rating,
                created_at=created, closed_at=created if status == RequestStatus.COMPLETED else None,
                created_by_name="Импорт из Excel",
            ))
        db.flush()

        # учётные записи для ручной проверки ролей
        pwd = {"manager": hash_password("manager123"), "tenant": hash_password("tenant123"),
               "worker": hash_password("worker123")}
        db.add(AppUser(username="manager", password_hash=pwd["manager"], role=Role.MANAGER,
                       full_name="Управляющий (тест)", organization="УК СкладСервис"))
        for t in db.scalars(select(Tenant).order_by(Tenant.id)):
            db.add(AppUser(username=f"tenant{t.id}", password_hash=pwd["tenant"], role=Role.TENANT, tenant_id=t.id,
                           full_name=t.contact_name or t.name, organization=t.name))
        if not imported_workers:
            w = Worker(full_name="Рабочий (тест)", specialty=Specialty.UNIVERSAL, phone="+7 (900) 000-00-00")
            db.add(w)
            db.flush()
            imported_workers = [w]
        worker_for_login = imported_workers[0]
        db.add(AppUser(username="worker", password_hash=pwd["worker"], role=Role.WORKER,
                       worker_id=worker_for_login.id, full_name=worker_for_login.full_name,
                       organization="УК СкладСервис"))

        db.flush()
        _reset_sequences(db)
        db.commit()
        return {name: len(rows) for name, rows in sheets.items()}
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("xlsx", type=Path, nargs="?", default=Path("tests/Testovye_dannye.xlsx"))
    ap.add_argument("--reset", action="store_true", help="пересоздать таблицы перед загрузкой")
    ap.add_argument("--requests-date", type=date.fromisoformat, default=None)
    args = ap.parse_args()
    try:
        counts = load(args.xlsx, reset=args.reset, requests_date=args.requests_date)
    except (ImportErrorWithRow, FileNotFoundError) as e:
        raise SystemExit(f"Ошибка: {e}")
    print("Загружено:", ", ".join(f"{k}: {v}" for k, v in counts.items()))
    print("Логины: manager/manager123, tenant1..tenant4/tenant123, worker/worker123")


if __name__ == "__main__":
    main()
