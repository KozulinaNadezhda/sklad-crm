import io


def test_auth_required(client):
    assert client.get("/api/premises").status_code == 401


def test_worker_login_is_separate(client):
    ok = client.post("/api/auth/worker-login", json={"username": "worker", "password": "worker123"})
    assert ok.status_code == 200 and ok.json()["user"]["role"] == "worker"
    bad = client.post("/api/auth/worker-login", json={"username": "manager", "password": "manager123"})
    assert bad.status_code == 401


def test_list_premises_matches_frontend_shape(client, manager):
    r = client.get("/api/premises", headers=manager)
    assert r.status_code == 200
    items = r.json()
    assert len(items) == 7
    p = items[1]
    assert set(p) == {"id", "complex", "address", "building", "number", "area", "ceiling_height",
                      "gate_height", "floor_load", "temp_mode", "target_temp_c", "status", "contract"}
    assert p["number"] == "А-102" and p["building"] == "Корпус А" and p["status"] == "Занят"
    assert p["contract"] == 1 and p["area"] == 300.0 and p["temp_mode"] == "standard"


def test_filters_and_summary(client, manager):
    r = client.get("/api/premises", params={"complex": "Логопарк «Юг»", "status": "Свободен"}, headers=manager)
    assert [p["number"] for p in r.json()] == ["В-5"]
    s = client.get("/api/premises/summary", headers=manager).json()
    assert s == {"total": 7, "free": 2, "occupied": 4, "repair": 1, "emergency": 0}


def test_create_premises(client, manager):
    payload = {"complex": "Логопарк «Север»", "address": "x", "building": "Г", "number": "Г-1", "area": 120,
               "ceiling_height": 8, "gate_height": 4, "floor_load": 3, "temp_mode": "cool"}
    r = client.post("/api/premises", json=payload, headers=manager)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["building"] == "Корпус Г" and body["status"] == "Свободен" and body["contract"] is None
    assert client.post("/api/premises", json=payload, headers=manager).status_code == 409
    assert client.get("/api/premises", headers=manager).json()[-1]["number"] == "Г-1"


def test_validation_and_roles(client, manager, tenant):
    bad = {"complex": "К", "building": "А", "number": "1", "area": -5, "ceiling_height": 1, "gate_height": 1, "floor_load": 1}
    assert client.post("/api/premises", json=bad, headers=manager).status_code == 422
    assert client.post("/api/premises", json=bad, headers=tenant).status_code == 403


def test_tenant_sees_only_own_premises(client, tenant):
    r = client.get("/api/premises", headers=tenant)
    assert sorted(p["number"] for p in r.json()) == ["А-102", "Б-201"]


def test_tenants_with_past_contracts(client, manager):
    r = client.get("/api/tenants", headers=manager)
    t1 = r.json()[0]
    assert t1["reliability_status"] == "Благонадежный / Рекомендован" and t1["debt_amount"] == 0
    assert len(t1["contracts"]) == 2 and len(t1["rental_history"]) == 2
    assert {"premises_id", "date_from", "date_to"} == set(t1["rental_history"][0])


def test_contract_lifecycle_and_overlap(client, manager):
    # новое помещение + арендатор
    p = client.post("/api/premises", json={"complex": "Логопарк «Юг»", "building": "В", "number": "В-99", "area": 50,
                    "ceiling_height": 5, "gate_height": 3, "floor_load": 2}, headers=manager).json()
    body = {"premises_id": p["id"], "tenant_id": 4, "date_from": "2026-01-01", "date_to": "2026-12-31",
            "rate_rub_month": 70000, "service_package": "service_360"}
    c = client.post("/api/contracts", json=body, headers=manager)
    assert c.status_code == 201, c.text
    cid = c.json()["id"]
    assert c.json()["status"] == "draft" and c.json()["number"].startswith("Д-2026/")
    # второй договор на то же помещение запрещён
    assert client.post("/api/contracts", json=body, headers=manager).status_code == 409
    # активировать без встречи и скана нельзя
    assert client.post(f"/api/contracts/{cid}/activate", headers=manager).status_code == 409
    m = client.post(f"/api/contracts/{cid}/schedule-meeting", json={"meeting_date": "2025-12-20T10:00:00"}, headers=manager)
    assert m.json()["status"] == "signing_scheduled"
    assert client.post(f"/api/contracts/{cid}/activate", headers=manager).status_code == 409
    scan = client.post(f"/api/contracts/{cid}/scan", files={"file": ("scan.pdf", io.BytesIO(b"%PDF-1.4 x"), "application/pdf")}, headers=manager)
    assert scan.status_code == 200 and scan.json()["signed_scan_name"] == "scan.pdf"
    act = client.post(f"/api/contracts/{cid}/activate", headers=manager)
    assert act.json()["status"] == "active"
    assert client.get(f"/api/premises/{p['id']}", headers=manager).json()["status"] == "Занят"
    term = client.post(f"/api/contracts/{cid}/terminate", headers=manager).json()
    assert term["status"] == "terminated" and term["terminated_at"]
    assert client.get(f"/api/premises/{p['id']}", headers=manager).json()["status"] == "Свободен"


def test_db_exclusion_constraint(client, manager):
    """Даже в обход API БД не пустит два активных договора с пересекающимися датами."""
    import pytest
    from datetime import date
    from sqlalchemy.exc import IntegrityError
    from app.database import SessionLocal
    from app.models import Contract
    db = SessionLocal()
    db.add(Contract(number="X-overlap", premises_id=2, tenant_id=2, date_from=date(2025, 6, 1),
                    date_to=date(2025, 7, 1), rate_rub_month=1, status="active"))
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()
    db.close()


def test_contract_pdf(client, manager, tenant):
    r = client.get("/api/contracts/1/pdf", headers=manager)
    assert r.status_code == 200 and r.headers["content-type"] == "application/pdf" and r.content.startswith(b"%PDF")
    assert client.get("/api/contracts/1/pdf", headers=tenant).status_code == 200
    assert client.get("/api/contracts/3/pdf", headers=tenant).status_code == 404  # чужой договор
    token = manager["Authorization"].split()[1]
    assert client.get(f"/api/contracts/1/pdf?token={token}").status_code == 200


def test_pnl(client, manager):
    # июнь 2025: активны Д-01 (120000), Д-02 (80000), Д-03 (150000); ремонтов в этом месяце нет
    r = client.get("/api/finance/pnl", params={"month": "2025-06"}, headers=manager).json()
    assert r["income"] == 350000 and r["expenses"] == 0 and r["profit"] == 350000 and r["active_contracts"] == 3
    # март 2026: активен только Д-03 (150000); расходы: 5000 (закрыта 06.03) + 12000 (на проверке, создана 11.03)
    r = client.get("/api/finance/pnl", params={"month": "2026-03"}, headers=manager).json()
    assert r["income"] == 150000 and r["expenses"] == 17000 and r["profit"] == 133000
    r = client.get("/api/finance/pnl", params={"month": "2026-03", "complex": "Логопарк «Север»"}, headers=manager).json()
    assert r["income"] == 0 and r["expenses"] == 12000
    assert client.get("/api/finance/pnl", params={"month": "2026-13"}, headers=manager).status_code == 422


def test_readings_flow(client, manager, tenant):
    # у арендатора t1 есть приборы 1..3; принятое показание прибора 2 = 135, меньше нельзя
    low = client.post("/api/readings", json={"meter_id": 2, "current_value": 100}, headers=tenant)
    assert low.status_code == 422
    ok = client.post("/api/readings", json={"meter_id": 2, "current_value": 150}, headers=tenant)
    assert ok.status_code == 201 and ok.json()["previous_value"] == 135 and ok.json()["status"] == "Ожидает проверки"
    foreign = client.post("/api/readings", json={"meter_id": 4, "current_value": 9999}, headers=tenant)
    assert foreign.status_code == 404
    rid = ok.json()["id"]
    assert client.post(f"/api/readings/{rid}/reject", json={"reason": "Нечётко"}, headers=manager).json()["status"] == "Отклонено"
    assert client.post(f"/api/readings/{rid}/accept", headers=manager).status_code == 409


def test_request_full_cycle(client, manager, tenant, worker):
    photo = client.post("/api/files", files={"file": ("p.png", io.BytesIO(b"\x89PNG fake"), "image/png")}, headers=tenant).json()
    r = client.post("/api/requests", json={"premises_id": 2, "title": "Уборка бокса", "category": "Клининг",
                    "urgency": "Плановая", "photo_file_id": photo["id"]}, headers=tenant)
    assert r.status_code == 201, r.text
    rid = r.json()["id"]
    assert r.json()["status"] == "Новая" and r.json()["photo_url"] == f"/api/files/{photo['id']}"
    # чужое помещение
    assert client.post("/api/requests", json={"premises_id": 4, "title": "x"}, headers=tenant).status_code == 403
    # рабочий видит свободную заявку и берёт её
    assert rid in [x["id"] for x in client.get("/api/requests", headers=worker).json()]
    assert client.post(f"/api/requests/{rid}/take", headers=worker).json()["status"] == "В работе"
    res = client.post(f"/api/requests/{rid}/submit", json={"result_photo_file_id": photo["id"], "worker_comment": "Готово"}, headers=worker)
    assert res.json()["status"] == "На проверке"
    # принять без оценки нельзя
    assert client.post(f"/api/requests/{rid}/review", json={"approved": True}, headers=manager).status_code == 422
    back = client.post(f"/api/requests/{rid}/review", json={"approved": False, "manager_comment": "Не домыли"}, headers=manager)
    assert back.json()["status"] == "В работе"
    client.post(f"/api/requests/{rid}/submit", json={"worker_comment": "Домыл"}, headers=worker)
    done = client.post(f"/api/requests/{rid}/review", json={"approved": True, "quality_rating": 4, "repair_cost": 3500}, headers=manager).json()
    assert done["status"] == "Выполнено" and done["quality_rating"] == 4 and done["repair_cost"] == 3500 and done["closed_at"]
    stats = {w["id"]: w for w in client.get("/api/workers", headers=manager).json()}
    assert stats[1]["completed"] == 1 and stats[1]["avg_rating"] == 4.0
    assert client.get(f"/api/files/{photo['id']}", headers=manager).status_code == 200


def test_worker_cannot_touch_manager_endpoints(client, worker):
    assert client.get("/api/tenants", headers=worker).status_code == 403
    assert client.get("/api/finance/pnl", headers=worker).status_code == 403
    assert client.get("/api/finance/report/pdf", headers=worker).status_code == 403


def test_create_user_for_worker(client, manager):
    w = client.post("/api/workers", json={"full_name": "Новиков Сергей", "specialty": "Электрик", "phone": "+7"}, headers=manager).json()
    u = client.post("/api/users", json={"username": "novikov", "password": "secret1", "role": "worker",
                    "full_name": "Новиков Сергей", "worker_id": w["id"]}, headers=manager)
    assert u.status_code == 201 and u.json()["specialty"] == "Электрик"
    assert client.post("/api/auth/worker-login", json={"username": "novikov", "password": "secret1"}).status_code == 200


def test_create_user_for_tenant(client, manager):
    tenant_record = client.post(
        "/api/tenants",
        json={"name": "ООО Новый арендатор", "contact_name": "Иван Иванов", "phone": "+79990000000"},
        headers=manager,
    )
    assert tenant_record.status_code == 201, tenant_record.text
    tenant_id = tenant_record.json()["id"]

    payload = {
        "username": "new_tenant_login",
        "password": "tenantpass123",
        "role": "tenant",
        "full_name": "Иван Иванов",
        "phone": "+79990000000",
        "email": "tenant@example.com",
        "organization": "ООО Новый арендатор",
        "tenant_id": tenant_id,
    }
    created = client.post("/api/users", json=payload, headers=manager)
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["role"] == "tenant"
    assert body["tenant_id"] == tenant_id
    assert body["full_name"] == "Иван Иванов"

    login = client.post(
        "/api/auth/login",
        json={"username": payload["username"], "password": payload["password"]},
    )
    assert login.status_code == 200, login.text
    assert login.json()["user"]["role"] == "tenant"
    assert login.json()["user"]["tenant_id"] == tenant_id


def test_create_tenant_user_requires_tenant_id(client, manager):
    payload = {
        "username": "tenant_without_link",
        "password": "tenantpass123",
        "role": "tenant",
        "full_name": "Иван Иванов",
    }
    response = client.post("/api/users", json=payload, headers=manager)
    assert response.status_code == 422


def test_create_tenant_user_rejects_unknown_tenant(client, manager):
    payload = {
        "username": "tenant_unknown_link",
        "password": "tenantpass123",
        "role": "tenant",
        "full_name": "Иван Иванов",
        "tenant_id": 999999,
    }
    response = client.post("/api/users", json=payload, headers=manager)
    assert response.status_code == 404


def test_update_current_user_profile(client, manager):
    response = client.patch(
        "/api/auth/me",
        json={"phone": "+79991112233", "email": "manager.updated@example.com"},
        headers=manager,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["phone"] == "+79991112233"
    assert body["email"] == "manager.updated@example.com"
    assert body["role"] == "manager"


def test_change_current_user_password(client, manager):
    response = client.patch(
        "/api/auth/me",
        json={"current_password": "manager123", "new_password": "manager456"},
        headers=manager,
    )
    assert response.status_code == 200, response.text

    login_new = client.post(
        "/api/auth/login",
        json={"username": "manager", "password": "manager456"},
    )
    assert login_new.status_code == 200, login_new.text

    login_old = client.post(
        "/api/auth/login",
        json={"username": "manager", "password": "manager123"},
    )
    assert login_old.status_code == 401


def test_change_password_rejects_wrong_current_password(client, worker):
    response = client.patch(
        "/api/auth/me",
        json={"current_password": "wrongpass", "new_password": "worker456"},
        headers=worker,
    )
    assert response.status_code == 400


def test_change_password_requires_both_password_fields(client, tenant):
    response = client.patch(
        "/api/auth/me",
        json={"new_password": "tenant456"},
        headers=tenant,
    )
    assert response.status_code == 400


def test_update_profile_requires_auth(client):
    response = client.patch("/api/auth/me", json={"phone": "+79990001122"})
    assert response.status_code == 401


def test_manager_resets_tenant_password(client, manager):
    response = client.post(
        "/api/users/reset-password",
        json={"tenant_id": 1, "new_password": "tenantnew123"},
        headers=manager,
    )
    assert response.status_code == 200, response.text
    assert client.post(
        "/api/auth/login",
        json={"username": "tenant", "password": "tenantnew123"},
    ).status_code == 200
    assert client.post(
        "/api/auth/login",
        json={"username": "tenant", "password": "tenant123"},
    ).status_code == 401


def test_manager_resets_worker_password(client, manager):
    response = client.post(
        "/api/users/reset-password",
        json={"worker_id": 1, "new_password": "workernew123"},
        headers=manager,
    )
    assert response.status_code == 200, response.text
    assert client.post(
        "/api/auth/worker-login",
        json={"username": "worker", "password": "workernew123"},
    ).status_code == 200
    assert client.post(
        "/api/auth/worker-login",
        json={"username": "worker", "password": "worker123"},
    ).status_code == 401


def test_password_reset_is_manager_only(client, tenant, worker):
    payload = {"tenant_id": 1, "new_password": "anotherpass123"}
    assert client.post("/api/users/reset-password", json=payload, headers=tenant).status_code == 403
    assert client.post(
        "/api/users/reset-password",
        json={"worker_id": 1, "new_password": "anotherpass123"},
        headers=worker,
    ).status_code == 403


def test_password_reset_requires_exactly_one_target(client, manager):
    assert client.post(
        "/api/users/reset-password",
        json={"new_password": "anotherpass123"},
        headers=manager,
    ).status_code == 422
    assert client.post(
        "/api/users/reset-password",
        json={"tenant_id": 1, "worker_id": 1, "new_password": "anotherpass123"},
        headers=manager,
    ).status_code == 422


def test_password_reset_unknown_target_returns_404(client, manager):
    assert client.post(
        "/api/users/reset-password",
        json={"tenant_id": 999999, "new_password": "anotherpass123"},
        headers=manager,
    ).status_code == 404
