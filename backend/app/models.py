from __future__ import annotations

from typing import List, Optional
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean, CheckConstraint, Date, DateTime, Enum as SAEnum, ForeignKey, Integer,
    Numeric, String, Text, UniqueConstraint, func, text,
)
from sqlalchemy.dialects.postgresql import ExcludeConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.enums import (
    ContractStatus, MeterType, PremisesStatus, Reliability, ReadingStatus, RequestCategory,
    RequestStatus, Role, ServicePackage, Specialty, TempMode, TenantType, Urgency,
)


def pg_enum(enum_cls, length: int = 64):
    """Enum, хранящийся как VARCHAR со значениями из enum (без нативных типов PostgreSQL).
    Так проще менять списки значений через миграции."""
    return SAEnum(
        enum_cls, native_enum=False, length=length, validate_strings=True,
        values_callable=lambda e: [m.value for m in e],
    )


class Complex(Base):
    __tablename__ = "complex"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    address: Mapped[Optional[str]] = mapped_column(String(255))

    buildings: Mapped[List[Building]] = relationship(back_populates="complex")


class Building(Base):
    __tablename__ = "building"
    __table_args__ = (UniqueConstraint("complex_id", "name"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    complex_id: Mapped[int] = mapped_column(ForeignKey("complex.id"))
    name: Mapped[str] = mapped_column(String(60))

    complex: Mapped[Complex] = relationship(back_populates="buildings")


class Premises(Base):
    __tablename__ = "premises"
    __table_args__ = (UniqueConstraint("building_id", "number"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    building_id: Mapped[int] = mapped_column(ForeignKey("building.id"), index=True)
    number: Mapped[str] = mapped_column(String(30))
    area: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    ceiling_height: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    gate_height: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    floor_load: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    temp_mode: Mapped[TempMode] = mapped_column(pg_enum(TempMode), default=TempMode.STANDARD)
    target_temp_c: Mapped[Optional[Decimal]] = mapped_column(Numeric(5, 1))
    status: Mapped[PremisesStatus] = mapped_column(
        pg_enum(PremisesStatus), default=PremisesStatus.FREE, index=True
    )

    building: Mapped[Building] = relationship()
    meters: Mapped[List[Meter]] = relationship(back_populates="premises")


class Tenant(Base):
    __tablename__ = "tenant"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255))
    type: Mapped[TenantType] = mapped_column(pg_enum(TenantType, 16), default=TenantType.OOO)
    inn: Mapped[Optional[str]] = mapped_column(String(12))
    kpp: Mapped[Optional[str]] = mapped_column(String(9))
    legal_address: Mapped[Optional[str]] = mapped_column(String(255))
    contact_name: Mapped[Optional[str]] = mapped_column(String(255))
    phone: Mapped[Optional[str]] = mapped_column(String(32))
    email: Mapped[Optional[str]] = mapped_column(String(255))
    reliability_status: Mapped[Reliability] = mapped_column(
        pg_enum(Reliability), default=Reliability.TRUSTED
    )
    debt_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=0)

    contracts: Mapped[List[Contract]] = relationship(back_populates="tenant")


class Worker(Base):
    __tablename__ = "worker"
    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(255))
    specialty: Mapped[Specialty] = mapped_column(pg_enum(Specialty))
    phone: Mapped[Optional[str]] = mapped_column(String(32))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class File(Base):
    __tablename__ = "file"
    id: Mapped[int] = mapped_column(primary_key=True)
    original_name: Mapped[str] = mapped_column(String(255))
    stored_name: Mapped[str] = mapped_column(String(255), unique=True)
    mime_type: Mapped[str] = mapped_column(String(100))
    size_bytes: Mapped[int] = mapped_column(Integer)
    uploaded_by: Mapped[Optional[int]] = mapped_column(ForeignKey("app_user.id", use_alter=True, name="fk_file_uploaded_by"))
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class AppUser(Base):
    __tablename__ = "app_user"
    __table_args__ = (
        CheckConstraint(
            "(role = 'tenant' AND tenant_id IS NOT NULL) OR "
            "(role = 'worker' AND worker_id IS NOT NULL) OR role = 'manager'",
            name="app_user_role_link",
        ),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[Role] = mapped_column(pg_enum(Role, 16))
    full_name: Mapped[str] = mapped_column(String(255))
    phone: Mapped[Optional[str]] = mapped_column(String(32))
    email: Mapped[Optional[str]] = mapped_column(String(255))
    organization: Mapped[Optional[str]] = mapped_column(String(255))
    tenant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("tenant.id"))
    worker_id: Mapped[Optional[int]] = mapped_column(ForeignKey("worker.id"))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    tenant: Mapped[Optional[Tenant]] = relationship()
    worker: Mapped[Optional[Worker]] = relationship()


class Contract(Base):
    __tablename__ = "contract"
    __table_args__ = (
        CheckConstraint("date_to > date_from", name="contract_dates_order"),
        # Один склад: не может быть двух неразорванных договоров с пересекающимися датами.
        ExcludeConstraint(
            ("premises_id", "="),
            (text("daterange(date_from, date_to, '[]')"), "&&"),
            name="contract_no_overlap",
            where=text("status <> 'terminated'"),
            using="gist",
        ),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(40), unique=True)
    premises_id: Mapped[int] = mapped_column(ForeignKey("premises.id"), index=True)
    tenant_id: Mapped[int] = mapped_column(ForeignKey("tenant.id"), index=True)
    date_from: Mapped[date] = mapped_column(Date)
    date_to: Mapped[date] = mapped_column(Date)
    rate_rub_month: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    status: Mapped[ContractStatus] = mapped_column(
        pg_enum(ContractStatus), default=ContractStatus.DRAFT, index=True
    )
    meeting_date: Mapped[Optional[datetime]] = mapped_column(DateTime)
    signed_scan_file_id: Mapped[Optional[int]] = mapped_column(ForeignKey("file.id"))
    service_package: Mapped[ServicePackage] = mapped_column(
        pg_enum(ServicePackage), default=ServicePackage.BASIC
    )
    terminated_at: Mapped[Optional[date]] = mapped_column(Date)

    premises: Mapped[Premises] = relationship()
    tenant: Mapped[Tenant] = relationship(back_populates="contracts")
    signed_scan: Mapped[Optional[File]] = relationship()


class Meter(Base):
    __tablename__ = "meter"
    id: Mapped[int] = mapped_column(primary_key=True)
    premises_id: Mapped[int] = mapped_column(ForeignKey("premises.id"), index=True)
    type: Mapped[MeterType] = mapped_column(pg_enum(MeterType, 32))
    serial_number: Mapped[str] = mapped_column(String(64), unique=True)

    premises: Mapped[Premises] = relationship(back_populates="meters")


class MeterReading(Base):
    __tablename__ = "meter_reading"
    __table_args__ = (CheckConstraint("current_value >= previous_value", name="reading_monotonic"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    meter_id: Mapped[int] = mapped_column(ForeignKey("meter.id"), index=True)
    tenant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("tenant.id"))
    date: Mapped[date] = mapped_column(Date)
    previous_value: Mapped[Decimal] = mapped_column(Numeric(14, 3))
    current_value: Mapped[Decimal] = mapped_column(Numeric(14, 3))
    status: Mapped[ReadingStatus] = mapped_column(
        pg_enum(ReadingStatus), default=ReadingStatus.PENDING, index=True
    )
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text)
    photo_file_id: Mapped[Optional[int]] = mapped_column(ForeignKey("file.id"))
    reviewed_by: Mapped[Optional[int]] = mapped_column(ForeignKey("app_user.id"))
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime)

    meter: Mapped[Meter] = relationship()


class ServiceRequest(Base):
    __tablename__ = "request"
    __table_args__ = (
        CheckConstraint("quality_rating BETWEEN 1 AND 5", name="request_rating_range"),
        CheckConstraint("repair_cost IS NULL OR repair_cost >= 0", name="request_cost_positive"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    premises_id: Mapped[int] = mapped_column(ForeignKey("premises.id"), index=True)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[Optional[str]] = mapped_column(Text)
    category: Mapped[RequestCategory] = mapped_column(
        pg_enum(RequestCategory), default=RequestCategory.REPAIR
    )
    urgency: Mapped[Urgency] = mapped_column(pg_enum(Urgency, 32), default=Urgency.PLANNED)
    repair_cost: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    status: Mapped[RequestStatus] = mapped_column(
        pg_enum(RequestStatus, 32), default=RequestStatus.NEW, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    closed_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    created_by: Mapped[Optional[int]] = mapped_column(ForeignKey("app_user.id"))
    created_by_name: Mapped[Optional[str]] = mapped_column(String(255))
    photo_file_id: Mapped[Optional[int]] = mapped_column(ForeignKey("file.id"))
    worker_id: Mapped[Optional[int]] = mapped_column(ForeignKey("worker.id"), index=True)
    result_photo_file_id: Mapped[Optional[int]] = mapped_column(ForeignKey("file.id"))
    worker_comment: Mapped[Optional[str]] = mapped_column(Text)
    quality_rating: Mapped[Optional[int]] = mapped_column(Integer)
    manager_comment: Mapped[Optional[str]] = mapped_column(Text)

    premises: Mapped[Premises] = relationship()
