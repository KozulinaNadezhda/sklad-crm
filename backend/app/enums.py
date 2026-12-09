"""Справочники. Значения совпадают с тем, что ждёт фронтенд (frontend/src/utils/constants.js)."""
import enum


class Role(str, enum.Enum):
    MANAGER = "manager"
    TENANT = "tenant"
    WORKER = "worker"


class PremisesStatus(str, enum.Enum):
    FREE = "Свободен"
    OCCUPIED = "Занят"
    REPAIR = "Ремонт"
    EMERGENCY = "Аварийное"


class TempMode(str, enum.Enum):
    STANDARD = "standard"
    COOL = "cool"
    FREEZER = "freezer"


TEMP_MODE_LABELS = {
    TempMode.STANDARD: "Отапливаемый (+15…+25 °C)",
    TempMode.COOL: "Холодильный (+2…+8 °C)",
    TempMode.FREEZER: "Морозильный (-18…-25 °C)",
}


class ContractStatus(str, enum.Enum):
    DRAFT = "draft"
    SIGNING_SCHEDULED = "signing_scheduled"
    ACTIVE = "active"
    TERMINATED = "terminated"


OPEN_CONTRACT_STATUSES = (
    ContractStatus.DRAFT,
    ContractStatus.SIGNING_SCHEDULED,
    ContractStatus.ACTIVE,
)


class ServicePackage(str, enum.Enum):
    BASIC = "basic"
    COMFORT = "comfort"
    SERVICE_360 = "service_360"


SERVICE_PACKAGE_NAMES = {
    ServicePackage.BASIC: "Только площадь",
    ServicePackage.COMFORT: "Технический комфорт",
    ServicePackage.SERVICE_360: "Складской сервис 360°",
}


class TenantType(str, enum.Enum):
    OOO = "ООО"
    IP = "ИП"
    AO = "АО"


class Reliability(str, enum.Enum):
    TRUSTED = "Благонадежный / Рекомендован"
    DELAYED = "Есть задержки оплаты"
    BLACKLIST = "В черном списке / Не заселять"


class MeterType(str, enum.Enum):
    ELECTRICITY = "Электричество"
    WATER = "Вода"
    HEATING = "Отопление"


METER_UNITS = {
    MeterType.ELECTRICITY: "кВт·ч",
    MeterType.WATER: "м³",
    MeterType.HEATING: "Гкал",
}


class ReadingStatus(str, enum.Enum):
    PENDING = "Ожидает проверки"
    ACCEPTED = "Принято"
    REJECTED = "Отклонено"


class Specialty(str, enum.Enum):
    ELECTRICIAN = "Электрик"
    PLUMBER = "Сантехник"
    CLEANING = "Клининг"
    GATES = "Техник ворот"
    UNIVERSAL = "Универсал"


class RequestCategory(str, enum.Enum):
    REPAIR = "Ремонт и инженерия"
    GATES = "Ворота и погрузка"
    CLEANING = "Клининг"
    TERRITORY = "Территория и снег"
    SANITARY = "Санобработка"


class Urgency(str, enum.Enum):
    EMERGENCY = "Аварийная"
    URGENT = "Срочная"
    PLANNED = "Плановая"


class RequestStatus(str, enum.Enum):
    NEW = "Новая"
    IN_PROGRESS = "В работе"
    CHECKING = "На проверке"
    COMPLETED = "Выполнено"
    CANCELLED = "Отменена"
