"""Проверки на данных из tests/Testovye_dannye.xlsx (загружаются в тестовую БД заново)."""
from datetime import date
from pathlib import Path

import pytest

from app import import_xlsx, seed
from app.database import Base, SessionLocal, engine, init_db
from app.models import Contract, MeterReading, Premises, Tenant, Worker, ServiceRequest
from sqlalchemy import select

XLSX = Path(__file__).parent / "Testovye_dannye.xlsx"
pytestmark = pytest.mark.skipif(not XLSX.exists(), reason="нет tests/Testovye_dannye.xlsx")


@pytest.fixture(scope="module", autouse=True)
def xlsx_data():
    import_xlsx.load(XLSX, reset=True, requests_date=date(2026, 12, 1))
    yield
    # вернуть общую демо-БД, чтобы не влиять на другие тесты
    Base.metadata.drop_all(engine)
    init_db()
    seed.run()


def test_counts_and_normalization():
    db = SessionLocal()
    try:
        assert db.query(Premises).count() == 6
        t = db.get(Tenant, 2)
        assert t.kpp is None and t.contact_name == "Иванов Андрей Петрович"  # '-' и пробелы убраны
        assert t.reliability_status.value == "В черном списке / Не заселять" and float(t.debt_amount) == 500000
        c = db.get(Contract, 2)
        assert c.status.value == "draft" and c.meeting_date is None          # 'Черновик ' и '-'
        assert c.service_package.value == "basic"
        assert db.get(Contract, 3).service_package.value == "comfort"
        assert db.get(Contract, 4).service_package.value == "service_360"
        assert db.get(Contract, 5).status.value == "terminated"
        p = db.get(Premises, 5)
        assert p.temp_mode.value == "cool" and float(p.target_temp_c) == 0     # 'Холодный '
        assert float(db.get(Premises, 1).target_temp_c) == 16                 # '+16'
        assert db.query(Worker).count() == 5
        assert db.get(Worker, 3).specialty.value == "Клининг"
        req1 = db.get(ServiceRequest, 1)
        assert req1.category.value == "Ремонт и инженерия"
        assert req1.worker_id == 1 and req1.quality_rating == 5
        req4 = db.get(ServiceRequest, 4)
        assert req4.category.value == "Территория и снег" and req4.worker_id == 4
        req5 = db.get(ServiceRequest, 5)
        assert req5.category.value == "Клининг" and req5.worker_id == 3 and req5.quality_rating == 4
        # серийный номер без таба, исходное показание принято как база
        base = db.scalar(select(MeterReading).where(MeterReading.meter_id == 4))
        assert float(base.current_value) == 1250.5 and base.status.value == "Принято"
    finally:
        db.close()


def test_premises_list_and_summary(client, manager):
    items = client.get("/api/premises", headers=manager).json()
    assert [p["number"] for p in items] == ["Бокс 103", "Бокс 105", "Бокс 245", "Бокс 250", "Бокс 101", "Бокс 150"]
    by_number = {p["number"]: p for p in items}
    assert by_number["Бокс 101"]["contract"] == 1 and by_number["Бокс 101"]["building"] == "Корпус А"
    assert by_number["Бокс 103"]["contract"] is None            # единственный договор завершён
    assert by_number["Бокс 105"]["contract"] == 3 and by_number["Бокс 250"]["contract"] == 2
    assert client.get("/api/premises/summary", headers=manager).json() == {
        "total": 6, "free": 3, "occupied": 2, "repair": 1, "emergency": 0}
    only_high = client.get("/api/premises", params={"complex": "Логопарк «Высота»"}, headers=manager).json()
    assert len(only_high) == 4


def test_tenants_with_contract_history(client, manager):
    tenants = {t["id"]: t for t in client.get("/api/tenants", headers=manager).json()}
    assert [c["number"] for c in tenants[1]["contracts"]] == ["Д-15/27", "Д-11/24"]   # новые первыми
    assert tenants[3]["reliability_status"] == "Есть задержки оплаты" and tenants[3]["debt_amount"] == 15000
    assert len(tenants[2]["rental_history"]) == 1 and tenants[2]["rental_history"][0]["date_to"] == "2026-04-16"
    past = client.get("/api/tenants", params={"past_only": True}, headers=manager).json()
    past_numbers = {c["number"] for t in past for c in t["contracts"]}
    assert past_numbers == {"Д-10/24"}


def test_pnl_on_test_data(client, manager):
    # декабрь 2026: действуют Д-12/25 (600000) и Д-11/24 (450000); Д-14/26 только «назначена встреча»
    dec = client.get("/api/finance/pnl", params={"month": "2026-12"}, headers=manager).json()
    assert dec["income"] == 1050000 and dec["expenses"] == 51000 and dec["profit"] == 999000
    assert dec["active_contracts"] == 2 and dec["paid_requests"] == 5
    # декабрь 2025: заявок ещё нет, договор Д-12/25 действует с 04.12.2025
    old = client.get("/api/finance/pnl", params={"month": "2025-12"}, headers=manager).json()
    assert old["income"] == 1050000 and old["expenses"] == 0
    # после мая 2027 Д-11/24 закончился
    later = client.get("/api/finance/pnl", params={"month": "2027-06"}, headers=manager).json()
    assert later["income"] == 600000


def test_report_pdf_on_test_data(client, manager):
    r = client.get("/api/finance/report/pdf", params={"month": "2026-12"}, headers=manager)
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.headers["content-disposition"].startswith("attachment;")
    assert r.content.startswith(b"%PDF")
    filtered = client.get(
        "/api/finance/report/pdf",
        params={"month": "2026-12", "complex": "Логопарк «Высота»"},
        headers=manager,
    )
    assert filtered.status_code == 200 and filtered.content.startswith(b"%PDF")
    assert client.get("/api/finance/report/pdf", headers={}).status_code == 401


def test_imported_workers_endpoint(client, manager):
    workers = {w["id"]: w for w in client.get("/api/workers", headers=manager).json()}
    assert len(workers) == 5
    assert workers[1]["full_name"].strip() == "Смирнов Сергей Викторович"
    assert workers[1]["completed"] == 1 and workers[1]["avg_rating"] == 5.0
    assert workers[3]["completed"] == 1 and workers[3]["avg_rating"] == 4.0


def test_tenant_flow_on_test_data(client):
    r = client.post("/api/auth/login", json={"username": "tenant3", "password": "tenant123"})
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    mine = client.get("/api/premises", headers=h).json()
    assert [p["number"] for p in mine] == ["Бокс 101"]
    meters = client.get("/api/meters", headers=h).json()
    assert sorted(m["serial_number"] for m in meters) == ["EL-99001234", "WT-11022334"]
    # база для электричества 32200: меньше нельзя, больше можно
    elec = next(m for m in meters if m["type"] == "Электричество")
    assert client.post("/api/readings", json={"meter_id": elec["id"], "current_value": 30000}, headers=h).status_code == 422
    ok = client.post("/api/readings", json={"meter_id": elec["id"], "current_value": 32500}, headers=h)
    assert ok.status_code == 201 and ok.json()["previous_value"] == 32200
    # PDF договора с целевой температурой
    pdf = client.get("/api/contracts/1/pdf", headers=h)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_new_premises_gets_free_id_after_import(client, manager):
    r = client.post("/api/premises", json={
        "complex": "Логопарк «Высота»", "building": "Корпус 6Е", "number": "Бокс 300", "area": 700,
        "ceiling_height": 6, "gate_height": 3, "floor_load": 3, "temp_mode": "standard", "target_temp_c": 18}, headers=manager)
    assert r.status_code == 201, r.text          # последовательность id сдвинута после загрузки
    assert r.json()["id"] == 7 and r.json()["target_temp_c"] == 18


def test_import_refuses_to_overwrite():
    with pytest.raises(import_xlsx.ImportErrorWithRow, match="--reset"):
        import_xlsx.load(XLSX, reset=False)
