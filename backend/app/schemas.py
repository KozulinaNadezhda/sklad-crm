"""Pydantic-схемы. Имена полей совпадают с frontend/src/data/mockData.js."""
from typing import List, Optional
from datetime import date as Date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.enums import (
    ContractStatus, MeterType, PremisesStatus, ReadingStatus, Reliability, RequestCategory,
    RequestStatus, Role, ServicePackage, Specialty, TempMode, TenantType, Urgency,
)


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- auth ----------
class LoginIn(BaseModel):
    username: str
    password: str


class ProfileUpdateIn(BaseModel):
    phone: Optional[str] = None
    email: Optional[str] = None
    current_password: Optional[str] = None
    new_password: Optional[str] = None


class UserOut(BaseModel):
    id: int
    name: str
    full_name: str
    role: Role
    phone: Optional[str] = None
    email: Optional[str] = None
    organization: Optional[str] = None
    tenant_id: Optional[int] = None
    worker_id: Optional[int] = None
    specialty: Optional[Specialty] = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- premises ----------
class PremisesCreate(BaseModel):
    complex: str = Field(min_length=1, description="Название комплекса, например «Логопарк «Север»»")
    address: Optional[str] = None
    building: str = Field(min_length=1, description="«Корпус А» или просто «А»")
    number: str = Field(min_length=1)
    area: float = Field(gt=0)
    ceiling_height: float = Field(gt=0)
    gate_height: float = Field(gt=0)
    floor_load: float = Field(gt=0)
    temp_mode: TempMode = TempMode.STANDARD
    target_temp_c: Optional[float] = Field(None, description="Целевая температура, °C")


class PremisesUpdate(BaseModel):
    address: Optional[str] = None
    number: Optional[str] = None
    area: Optional[float] = Field(None, gt=0)
    ceiling_height: Optional[float] = Field(None, gt=0)
    gate_height: Optional[float] = Field(None, gt=0)
    floor_load: Optional[float] = Field(None, gt=0)
    temp_mode: Optional[TempMode] = None
    target_temp_c: Optional[float] = None
    status: Optional[PremisesStatus] = None


class PremisesOut(BaseModel):
    id: int
    complex: str
    address: Optional[str]
    building: str
    number: str
    area: float
    ceiling_height: float
    gate_height: float
    floor_load: float
    temp_mode: TempMode
    target_temp_c: Optional[float] = None
    status: PremisesStatus
    contract: Optional[int]  # id текущего (неразорванного) договора


class PremisesSummary(BaseModel):
    total: int
    free: int
    occupied: int
    repair: int
    emergency: int


# ---------- tenants ----------
class TenantCreate(BaseModel):
    name: str = Field(min_length=1)
    type: TenantType = TenantType.OOO
    inn: Optional[str] = None
    kpp: Optional[str] = None
    legal_address: Optional[str] = None
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None


class TenantUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[TenantType] = None
    inn: Optional[str] = None
    kpp: Optional[str] = None
    legal_address: Optional[str] = None
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    reliability_status: Optional[Reliability] = None
    debt_amount: Optional[float] = Field(None, ge=0)


class RentalHistoryItem(BaseModel):
    premises_id: int
    date_from: Date
    date_to: Optional[Date]


class ContractOut(BaseModel):
    id: int
    number: str
    premises_id: int
    premises_number: Optional[str] = None
    tenant_id: int
    tenant_name: Optional[str] = None
    date_from: Date
    date_to: Date
    rate_rub_month: float
    status: ContractStatus
    meeting_date: Optional[datetime]
    signed_scan_file_id: Optional[int]
    signed_scan_name: Optional[str]
    service_package: ServicePackage
    service_package_name: str
    terminated_at: Optional[Date]


class TenantOut(BaseModel):
    id: int
    name: str
    type: TenantType
    inn: Optional[str]
    kpp: Optional[str]
    legal_address: Optional[str]
    contact_name: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    reliability_status: Reliability
    debt_amount: float
    rental_history: List[RentalHistoryItem]
    contracts: List[ContractOut]


# ---------- contracts ----------
class ContractCreate(BaseModel):
    premises_id: int
    tenant_id: int
    date_from: Date
    date_to: Date
    rate_rub_month: float = Field(gt=0)
    service_package: ServicePackage = ServicePackage.BASIC
    number: Optional[str] = Field(None, description="Если не указан, сгенерируется Д-ГГГГ/NN")


class MeetingIn(BaseModel):
    meeting_date: datetime


# ---------- meters ----------
class MeterCreate(BaseModel):
    premises_id: int
    type: MeterType
    serial_number: str = Field(min_length=1)


class MeterOut(BaseModel):
    id: int
    premises_id: int
    type: MeterType
    serial_number: str
    unit: str


class ReadingCreate(BaseModel):
    meter_id: int
    current_value: float = Field(ge=0)
    photo_file_id: Optional[int] = None
    date: Optional[Date] = None


class ReadingBatchIn(BaseModel):
    readings: List[ReadingCreate] = Field(min_length=1)


class RejectIn(BaseModel):
    reason: str = Field(min_length=1)


class ReadingOut(BaseModel):
    id: int
    meter_id: int
    date: Date
    previous_value: float
    current_value: float
    status: ReadingStatus
    rejection_reason: Optional[str]
    photo_url: Optional[str]
    tenant_id: Optional[int]


# ---------- workers ----------
class WorkerCreate(BaseModel):
    full_name: str = Field(min_length=1)
    specialty: Specialty
    phone: Optional[str] = None
    is_active: bool = True


class WorkerUpdate(BaseModel):
    full_name: Optional[str] = None
    specialty: Optional[Specialty] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None


class WorkerOut(BaseModel):
    id: int
    full_name: str
    specialty: Specialty
    phone: Optional[str]
    is_active: bool
    in_progress: int = 0
    completed: int = 0
    avg_rating: float = 0.0


# ---------- requests ----------
class RequestCreate(BaseModel):
    premises_id: int
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    category: RequestCategory = RequestCategory.REPAIR
    urgency: Urgency = Urgency.PLANNED
    photo_file_id: Optional[int] = None
    worker_id: Optional[int] = Field(None, description="Только менеджер может назначить сразу")


class AssignIn(BaseModel):
    worker_id: int


class CostIn(BaseModel):
    repair_cost: float = Field(ge=0)


class SubmitResultIn(BaseModel):
    result_photo_file_id: Optional[int] = None
    worker_comment: Optional[str] = None


class ReviewIn(BaseModel):
    approved: bool
    quality_rating: Optional[int] = Field(None, ge=1, le=5)
    repair_cost: Optional[float] = Field(None, ge=0)
    manager_comment: Optional[str] = None


class RequestOut(BaseModel):
    id: int
    premises_id: int
    premises_number: Optional[str] = None
    title: str
    description: Optional[str]
    category: RequestCategory
    urgency: Urgency
    repair_cost: Optional[float]
    status: RequestStatus
    created_at: datetime
    closed_at: Optional[datetime]
    created_by_name: Optional[str]
    photo_url: Optional[str]
    worker_id: Optional[int]
    result_photo_url: Optional[str]
    worker_comment: Optional[str]
    quality_rating: Optional[int]
    manager_comment: Optional[str]


# ---------- finance ----------
class PnLOut(BaseModel):
    month: str
    complex: Optional[str]
    income: float
    expenses: float
    profit: float
    active_contracts: int
    paid_requests: int


# ---------- files ----------
class FileOut(BaseModel):
    id: int
    original_name: str
    mime_type: str
    size_bytes: int
    url: str
