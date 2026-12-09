from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.config import settings
from app.database import init_db
from app.routers import (
    auth, contracts, dictionaries, files, finance, meters, premises, service_requests, tenants, users,
    workers,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.create_tables_on_startup:
        init_db()
    yield


app = FastAPI(title="СкладCRM API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

for module in (auth, users, premises, tenants, contracts, meters, service_requests, workers, finance, files,
               dictionaries):
    app.include_router(module.router)


@app.exception_handler(IntegrityError)
async def integrity_error_handler(_: Request, exc: IntegrityError):
    # Запасной обработчик: нарушение ограничений БД (дубликаты, пересечение договоров и т.д.)
    return JSONResponse(status_code=409, content={"detail": "Конфликт данных: нарушено ограничение БД"})


@app.get("/api/health", tags=["service"])
def health():
    return {"status": "ok"}
