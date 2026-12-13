# Spec 01: Модель данных, справочники (Enums) и API-контракт

## 1. Единые справочники (Enums)
Значения на Frontend (`frontend/src/utils/constants.js`) и Backend (`backend/app/enums.py`) должны совпадать 1-в-1:

- **Role:** `'manager'` | `'tenant'` | `'worker'`
- **PremisesStatus:** `'Свободен'` | `'Занят'` | `'Ремонт'` | `'Аварийное'`
- **TempMode:** `'standard'` (*Отапливаемый +15…+25 °C*) | `'cool'` (*Холодильный +2…+8 °C*) | `'freezer'` (*Морозильный -18…-25 °C*)
- **ContractStatus:** `'draft'` (*Черновик*) | `'signing_scheduled'` (*Назначена встреча*) | `'active'` (*Действует*) | `'terminated'` (*Расторгнут*)
  - Открытые договоры (`OPEN_CONTRACT_STATUSES`): `draft`, `signing_scheduled`, `active`.
- **ServicePackage:**
  - `'basic'` — *Только площадь* (аренда бокса; клининг/снег/доп. ремонт платно; SLA до 48 ч)
  - `'comfort'` — *Технический комфорт* (ТО инженерии/ворот и уборка снега у пандуса включены; SLA до 4 ч)
  - `'service_360'` — *Складской сервис 360°* (ТО, снег, клининг, вывоз мусора и санобработка включены; SLA до 2 ч)
- **TenantType:** `'ООО'` | `'ИП'` | `'АО'`
- **Reliability:** `'Благонадежный / Рекомендован'` | `'Есть задержки оплаты'` | `'В черном списке / Не заселять'`
- **MeterType:** `'Электричество'` (`кВт·ч`) | `'Вода'` (`м³`) | `'Отопление'` (`Гкал`)
- **ReadingStatus:** `'Ожидает проверки'` | `'Принято'` | `'Отклонено'`
- **Specialty (рабочие):** `'Электрик'` | `'Сантехник'` | `'Клининг'` | `'Техник ворот'` | `'Универсал'`
- **RequestCategory:** `'Ремонт и инженерия'` | `'Ворота и погрузка'` | `'Клининг'` | `'Территория и снег'` | `'Санобработка'`
- **Urgency:** `'Аварийная'` *(до 2 ч)* | `'Срочная'` *(до 24 ч)* | `'Плановая'` *(до 3 дн)*
- **RequestStatus:** `'Новая'` | `'В работе'` | `'На проверке'` | `'Выполнено'` | `'Отменена'`

## 2. Иерархия и основные сущности (PostgreSQL)
1. `complex (id, name, address)` -> `building (id, complex_id, name)` -> `premises (id, building_id, number, area, ceiling_height, gate_height, floor_load, temp_mode, target_temp_c, status)`.
2. `tenant (id, name, type, inn, kpp, legal_address, contact_name, phone, email, reliability_status, debt_amount)`.
3. `worker (id, full_name, specialty, phone, is_active)`.
4. `app_user (id, username, password_hash, role, full_name, phone, email, organization, tenant_id, worker_id, is_active)`.
5. `contract (id, number, premises_id, tenant_id, date_from, date_to, rate_rub_month, status, meeting_date, signed_scan_file_id, service_package, terminated_at)`.
6. `meter (id, premises_id, type, serial_number)` & `meter_reading (id, meter_id, tenant_id, date, previous_value, current_value, status, rejection_reason, photo_file_id)`.
7. `service_request (id, premises_id, title, description, category, urgency, repair_cost, status, created_at, closed_at, created_by_name, photo_file_id, worker_id, result_photo_file_id, worker_comment, quality_rating, manager_comment)`.
8. `file (id, original_name, stored_name, mime_type, size_bytes)`.

## 3. Карта API-эндпоинтов (FastAPI) и права (RBAC)
- **Auth & Service:**
  - `GET /api/health` -> `{"status": "ok"}` (публичный)
  - `POST /api/auth/login` (`{ username, password }`) -> `{ access_token, token_type, user }`
  - `GET /api/auth/me` -> `UserOut`
- **Помещения & Счётчики:**
  - `GET /api/premises` (Manager — все, Tenant — только свои, **Worker — 403 Forbidden!**)
  - `POST /api/premises`, `PATCH /api/premises/{id}` (Manager)
  - `GET /api/meters`, `POST /api/meters`
  - `GET /api/readings`, `POST /api/readings`, `POST /api/readings/{id}/accept`, `POST /api/readings/{id}/reject` (`{ reason }`)
- **Контрагенты & Договоры:**
  - `GET /api/tenants`, `POST /api/tenants`, `PATCH /api/tenants/{id}` (**Manager only; 403 для Tenant/Worker!**)
  - `GET /api/contracts`, `POST /api/contracts`, `POST /api/contracts/{id}/schedule-meeting` (`{ meeting_date }`), `POST /api/contracts/{id}/scan` (`multipart/form-data`), `POST /api/contracts/{id}/activate`, `POST /api/contracts/{id}/terminate`, `GET /api/contracts/{id}/pdf`
- **Сотрудники & Пользователи:**
  - `GET /api/workers`, `POST /api/workers`, `PATCH /api/workers/{id}` (`is_active: bool` — **метод `DELETE /api/workers/{id}` не используется, возвратит 405!**)
  - `POST /api/users` (создание логина для нового рабочего)
- **Заявки:**
  - `GET /api/requests`, `POST /api/requests`, `POST /api/requests/{id}/assign`, `PATCH /api/requests/{id}/cost`, `POST /api/requests/{id}/complete`, `POST /api/requests/{id}/cancel`, `POST /api/requests/{id}/take`, `POST /api/requests/{id}/submit`, `POST /api/requests/{id}/review`
- **Финансы и Файлы:**
  - `GET /api/finance/pnl?month=YYYY-MM&complex=...` (Manager only)
  - `GET /api/finance/report/pdf?month=YYYY-MM&complex=...` (Manager only -> PDF blob)
  - `POST /api/files` (`multipart/form-data` -> `{ id, url }`), `GET /api/files/{id}` (защищён Bearer-токеном -> на фронте отображать только через `<ProtectedImage />` / `fetchFileObjectUrl`, не через прямой `<img src>`!)

## 4. Инварианты загрузки данных по ролям на Frontend (`AppContext`)
- При `role === 'manager'`: загружать всё.
- При `role === 'tenant'`: загружать только `premises`, `contracts`, `meters`, `readings`, `requests`.
- При `role === 'worker'`: загружать **строго только** `/api/requests` (иначе вызов `/api/premises` вернёт `403 Forbidden`!).
- Функция `normalizeUser` в `AuthContext.jsx` очищает `(тест)` из имени пользователя с сервера и маппит системные заглушки «Управляющий (тест)» / «Рабочий (тест)» в человекочитаемые ФИО.

### Демо-аккаунты для входа и тестов
- Управляющий: `manager` / `manager123`
- Арендатор: `tenant` / `tenant123` (для БД из Excel — резервный логин `tenant3` / `tenant123`)
- Рабочий: `worker` / `worker123`