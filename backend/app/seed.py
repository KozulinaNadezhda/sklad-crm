"""Демо-данные из frontend/src/data/mockData.js.  Запуск:  python -m app.seed

Идентификаторы совпадают с порядком в mockData (p1 = 1, t1 = 1, c1 = 1 и т.д.).
Демо-пользователи: manager/manager123, tenant/tenant123 (арендатор t1), worker/worker123 (рабочий w1).
"""
from datetime import date, datetime
from io import BytesIO

from sqlalchemy import select

from app.database import SessionLocal, init_db
from app.enums import *  # noqa: F401,F403
from app.models import (
    AppUser, Building, Complex, Contract, File, Meter, MeterReading, Premises, ServiceRequest,
    Tenant, Worker,
)
from app.security import hash_password
from app.services.files import upload_root


def _placeholder_image() -> bytes:
    from PIL import Image, ImageDraw
    img = Image.new("RGB", (640, 400), (226, 232, 240))
    ImageDraw.Draw(img).text((20, 20), "demo photo", fill=(71, 85, 105))
    buf = BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()


def _placeholder_pdf(title: str) -> bytes:
    from reportlab.pdfgen import canvas
    buf = BytesIO()
    c = canvas.Canvas(buf)
    c.drawString(72, 760, title)
    c.save()
    return buf.getvalue()


def _file(db, name: str, mime: str, data: bytes) -> File:
    stored = f"seed-{name}"
    (upload_root() / stored).write_bytes(data)
    row = File(original_name=name, stored_name=stored, mime_type=mime, size_bytes=len(data))
    db.add(row)
    db.flush()
    return row


def run() -> None:
    init_db()
    db = SessionLocal()
    if db.scalar(select(Complex.id).limit(1)):
        print("База уже содержит данные, seed пропущен")
        return

    north = Complex(name="Логопарк «Север»", address="Московская обл., г. Химки, ул. Ленинградская, 15")
    south = Complex(name="Логопарк «Юг»", address="Московская обл., г. Домодедово, промзона «Юг», 4")
    db.add_all([north, south])
    db.flush()
    b = {}
    for cx in (north, south):
        for letter in "АБВ":
            b[(cx.id, letter)] = Building(complex_id=cx.id, name=f"Корпус {letter}")
    db.add_all(b.values())
    db.flush()

    S, O, R = PremisesStatus.FREE, PremisesStatus.OCCUPIED, PremisesStatus.REPAIR
    T = TempMode
    rows = [  # (complex, корпус, номер, area, ceiling, gate, load, temp, status)
        (north, "А", "А-101", 500, 12, 6, 5, T.STANDARD, S), (north, "А", "А-102", 300, 10, 4, 4, T.STANDARD, O),
        (north, "Б", "Б-201", 200, 8, 3, 3, T.COOL, O), (south, "А", "А-10", 400, 10, 5, 4, T.STANDARD, O),
        (south, "Б", "Б-15", 150, 6, 3, 2, T.FREEZER, R), (south, "В", "В-5", 250, 9, 4, 3, T.STANDARD, S),
        (north, "В", "В-302", 100, 6, 3, 2, T.STANDARD, O),
    ]
    for cx, letter, num, area, ch, gh, fl, tm, st in rows:
        db.add(Premises(building_id=b[(cx.id, letter)].id, number=num, area=area, ceiling_height=ch,
                        gate_height=gh, floor_load=fl, temp_mode=tm, status=st))

    TR = Reliability
    tenants = [
        ("ООО «Альфа-Логистик»", "ООО", "7701234567", "770101001", "г. Москва, ул. Складская, д. 1", "Иванов Иван Иванович", "+7 (999) 123-45-67", "ivanov@alfalogistic.ru", TR.TRUSTED, 0),
        ("ООО «Бета-Трейд»", "ООО", "7712345678", "771201001", "г. Москва, пр-т Мира, д. 50", "Смирнов Алексей", "+7 (999) 765-43-21", "smirnov@betatrade.ru", TR.DELAYED, 15000),
        ("ИП Иванов Петр Сергеевич", "ИП", "770512345678", None, "г. Москва, ул. Тверская, д. 10, кв. 5", "Иванов Петр", "+7 (916) 000-11-22", "petr.ivanov@mail.ru", TR.BLACKLIST, 45000),
        ("ООО «Гамма-Строй»", "ООО", "7798765432", "779801001", "г. Москва, ул. Строителей, д. 8", "Сидоров Олег", "+7 (926) 555-66-77", "sidorov@gammastroy.ru", TR.TRUSTED, 0),
    ]
    for name, typ, inn, kpp, addr, contact, phone, email, rel, debt in tenants:
        db.add(Tenant(name=name, type=TenantType(typ), inn=inn, kpp=kpp, legal_address=addr,
                      contact_name=contact, phone=phone, email=email, reliability_status=rel, debt_amount=debt))

    workers = [
        ("Петров Алексей Сергеевич", Specialty.PLUMBER, "+7 (900) 111-22-33"),
        ("Сидоров Дмитрий Иванович", Specialty.ELECTRICIAN, "+7 (900) 222-33-44"),
        ("Кузнецова Анна Олеговна", Specialty.CLEANING, "+7 (900) 333-44-55"),
        ("Смирнов Игорь Петрович", Specialty.GATES, "+7 (900) 444-55-66"),
        ("Волков Максим Андреевич", Specialty.UNIVERSAL, "+7 (900) 555-66-77"),
    ]
    for full_name, spec, phone in workers:
        db.add(Worker(full_name=full_name, specialty=spec, phone=phone, is_active=True))
    db.flush()

    photo = _file(db, "demo-photo.png", "image/png", _placeholder_image())
    scans = {n: _file(db, f"scan_contract_{n}.pdf", "application/pdf", _placeholder_pdf(f"Скан договора {n} (демо)"))
             for n in (1, 2, 3)}

    CS, SP = ContractStatus, ServicePackage
    contracts = [  # номер, premises, tenant, с, по, ставка, статус, встреча, скан, пакет
        ("Д-2025/01", 2, 1, date(2025, 1, 1), date(2025, 12, 31), 120000, CS.ACTIVE, datetime(2024, 12, 25, 10, 0), 1, SP.COMFORT),
        ("Д-2025/02", 3, 1, date(2025, 3, 1), date(2026, 2, 28), 80000, CS.ACTIVE, datetime(2025, 2, 20, 14, 30), 2, SP.BASIC),
        ("Д-2025/03", 4, 2, date(2025, 5, 1), date(2026, 4, 30), 150000, CS.ACTIVE, datetime(2025, 4, 25, 11, 0), 3, SP.SERVICE_360),
        ("Д-2025/04", 7, 4, date(2025, 6, 1), date(2026, 5, 31), 45000, CS.SIGNING_SCHEDULED, datetime(2025, 5, 28, 15, 0), None, SP.BASIC),
        ("Д-2025/05", 1, 3, date(2025, 8, 1), date(2026, 7, 31), 160000, CS.DRAFT, None, None, SP.COMFORT),
    ]
    for number, pid, tid, d1, d2, rate, st, meet, scan, pkg in contracts:
        db.add(Contract(number=number, premises_id=pid, tenant_id=tid, date_from=d1, date_to=d2,
                        rate_rub_month=rate, status=st, meeting_date=meet,
                        signed_scan_file_id=scans[scan].id if scan else None, service_package=pkg))

    MT = MeterType
    for pid, mt, sn in [(2, MT.ELECTRICITY, "Э-998877"), (2, MT.WATER, "В-112233"), (3, MT.ELECTRICITY, "Э-445566"),
                        (4, MT.ELECTRICITY, "Э-778899"), (4, MT.HEATING, "Т-554433")]:
        db.add(Meter(premises_id=pid, type=mt, serial_number=sn))
    db.flush()

    RS = ReadingStatus
    for mid, d, prev, cur, st, reason, tid in [
        (1, date(2026, 3, 1), 1500, 1750, RS.PENDING, None, 1), (2, date(2026, 3, 1), 120, 135, RS.ACCEPTED, None, 1),
        (3, date(2026, 3, 1), 800, 820, RS.REJECTED, "Фото нечеткое, цифры не видны", 1),
        (4, date(2026, 3, 2), 3200, 3400, RS.PENDING, None, 2),
    ]:
        db.add(MeterReading(meter_id=mid, tenant_id=tid, date=d, previous_value=prev, current_value=cur,
                            status=st, rejection_reason=reason, photo_file_id=photo.id))

    RC, RQ, UG = RequestCategory, RequestStatus, Urgency
    for pid, title, desc, urg, cost, st, created, by, ph, cat, wid, res_ph, comment, rating, closed in [
        (2, "Протечка трубы (рядом диваны!)", "В углу у ворот образовалась лужа, капает с потолка. Под угрозой диваны арендатора. Нужен срочный ремонт.", UG.EMERGENCY, None, RQ.IN_PROGRESS, datetime(2026, 3, 10, 8, 30), "Иванов Иван", True, RC.REPAIR, 1, False, None, None, None),
        (4, "Не работает освещение", "Перегорели лампы в секции Б. Просьба заменить.", UG.PLANNED, 5000, RQ.COMPLETED, datetime(2026, 3, 5, 10, 0), "Смирнов Алексей", False, RC.REPAIR, 2, True, "Заменены лампы", 5, datetime(2026, 3, 6, 12, 0)),
        (3, "Стучит вентиляция", "Громкий металлический стук при работе вытяжки.", UG.URGENT, None, RQ.IN_PROGRESS, datetime(2026, 3, 9, 14, 15), "Иванов Иван", False, RC.REPAIR, None, False, None, None, None),
        (3, "Устранение протечки в корпусе Б", "Заварили трубу, протечка устранена.", UG.EMERGENCY, 12000, RQ.CHECKING, datetime(2026, 3, 11, 10, 0), "Иванов Иван", True, RC.REPAIR, 1, True, "Заменил участок трубы, проверил давление.", None, None),
        (7, "Расчистка снега у ворот", "Занесло подъездную площадку.", UG.URGENT, None, RQ.IN_PROGRESS, datetime(2026, 3, 12, 9, 0), "Сидоров Олег", False, RC.TERRITORY, 5, False, None, None, None),
    ]:
        db.add(ServiceRequest(
            premises_id=pid, title=title, description=desc, urgency=urg, repair_cost=cost, status=st,
            created_at=created, created_by_name=by, photo_file_id=photo.id if ph else None, category=cat,
            worker_id=wid, result_photo_file_id=photo.id if res_ph else None, worker_comment=comment,
            quality_rating=rating, closed_at=closed))

    org = "ООО «УК СкладСервис»"
    db.add_all([
        AppUser(username="manager", password_hash=hash_password("manager123"), role=Role.MANAGER,
                full_name="Петров Петр Петрович", phone="+7 (999) 111-22-33", email="manager@skladcrm.ru", organization=org),
        AppUser(username="tenant", password_hash=hash_password("tenant123"), role=Role.TENANT, tenant_id=1,
                full_name="Иванов Иван Иванович", phone="+7 (999) 123-45-67", email="ivanov@alfalogistic.ru",
                organization="ООО «Альфа-Логистик»"),
        AppUser(username="worker", password_hash=hash_password("worker123"), role=Role.WORKER, worker_id=1,
                full_name="Петров Алексей Сергеевич", phone="+7 (900) 111-22-33", email="petrov.worker@skladcrm.ru",
                organization=org),
    ])
    db.commit()
    print("Демо-данные загружены. Логины: manager/manager123, tenant/tenant123, worker/worker123")


if __name__ == "__main__":
    run()
