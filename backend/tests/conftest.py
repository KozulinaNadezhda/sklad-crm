import os
import tempfile

# Тесты идут в отдельную БД: создайте её командой `createdb sklad_test`.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://sklad:sklad@localhost:5432/sklad_test"
)
os.environ["UPLOAD_DIR"] = os.path.join(tempfile.gettempdir(), "sklad_test_uploads")
os.environ["CREATE_TABLES_ON_STARTUP"] = "false"

import pytest
from fastapi.testclient import TestClient

from app.database import Base, engine, init_db
from app.main import app
from app import seed


@pytest.fixture(scope="session", autouse=True)
def _database():
    from app import models  # noqa: F401
    Base.metadata.drop_all(engine)
    init_db()
    seed.run()
    yield


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def _login(client, username, password):
    r = client.post("/api/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session")
def manager(client):
    return _login(client, "manager", "manager123")


@pytest.fixture(scope="session")
def tenant(client):
    return _login(client, "tenant", "tenant123")


@pytest.fixture(scope="session")
def worker(client):
    return _login(client, "worker", "worker123")
