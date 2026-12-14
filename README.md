# 📦 СкладCRM — Система учёта и эксплуатации складских помещений

Полноценная Fullstack веб-платформа (с адаптивным мобильным интерфейсом и PWA) для автоматизации управления коммерческой складской недвижимостью: паспортизации помещений, ведения договоров аренды, контроля приборов учёта (ЖКУ), оценки надёжности контрагентов, диспетчеризации сервисных заявок и расчёта операционной прибыли (P&L).

---

## 🔗 Быстрые ссылки (открываются в режиме Инкогнито)

* 🌐 **Онлайн-демо (GitHub Pages):** [https://kozulinanadezhda.github.io/sklad-crm/](https://kozulinanadezhda.github.io/sklad-crm/)  
  *(При отсутствии запущенного бэкенда автоматически включается автономный демо-режим с полным функционалом интерфейса и кнопками быстрого входа для 3 ролей).*
* 📋 **Доска задач (GitHub Projects):** [https://github.com/users/KozulinaNadezhda/projects/3/views/1](https://github.com/users/KozulinaNadezhda/projects/3/views/1)
* 🎨 **Макеты и карта сайта (Figma):** [Публичная ссылка на Figma](https://www.figma.com/design/T8o3hxYYvcwhBG8oK8WcSR/%D0%A0%D0%B0%D0%B1%D0%BE%D1%87%D0%B8%D0%B9-%D1%84%D0%B0%D0%B9%D0%BB-%D1%81-%D0%BF%D1%80%D0%BE%D1%82%D0%BE%D1%82%D0%B8%D0%BF%D0%B0%D0%BC%D0%B8-%D0%A1%D0%BA%D0%BB%D0%B0%D0%B4CRM?node-id=0-1&t=oTbGoxf7Cddv3Azt-1)
* 📐 **Спецификации (SDD):** см. папку [`/specs`](./specs)

---

## 🗂 Структура репозитория

| Папка / Файл | Назначение | Подробная документация |
| :--- | :--- | :--- |
| **`/frontend`** | Клиентская часть (`React 18 + Vite + Tailwind CSS + PWA + Playwright`) | [`frontend/README.md`](./frontend/README.md) |
| **`/backend`** | Серверная часть (`Python + FastAPI + SQLAlchemy + PostgreSQL + ReportLab`) | [`backend/README.md`](./backend/README.md) |
| **`/specs`** | Формализованные спецификации проекта (модель данных, контракты, бизнес-правила, QA) | [`specs/00-project-overview.md`](./specs/00-project-overview.md) |
| **`/docs`** | Аналитика, CJM, конкурентный анализ, шаблоны PDF (`.md`), тестовый Excel, ПМИ | [`/docs`](./docs) |
| **`/.github/workflows`** | CI/CD пайплайн автоматической сборки и деплоя фронтенда на GitHub Pages | `deploy.yml` |

---

## ⚙️ Функционал по ролям (RBAC)

Система разделена на **3 ролевых контура** без открытой самостоятельной регистрации (строго B2B):

1. **👔 Управляющий складом (`manager`):**
   * **Помещения и P&L:** фильтрация по комплексам, корпусам, статусам и температурному режиму; живой расчёт доходов, расходов на ремонт и чистой прибыли; выгрузка сводного регламентного отчёта в **PDF** ($\le 5$ сек).
   * **Паспортизация и договоры:** создание новых комплексов и корпусов, редактирование паспорта, привязка счётчиков, проверка контрагентов (предупреждение о долгах и «чёрном списке»), 3 пакета аренды (*Только площадь / Технический комфорт / Складской сервис 360°*), дата очного выезда, загрузка скана оригинала и генерация **PDF-договора**.
   * **Контрагенты и Сотрудники:** база арендаторов с историей аренд и рейтингом надёжности; реестр мастеров с загрузкой, рейтингом качества **★ 1–5** и архивацией (`is_active`).
   * **Счётчики и Заявки:** приёмка или отклонение показаний с фотофиксацией и причиной; диспетчерская заявок с приоритетами SLA (*Аварийная 2 ч / Срочная 24 ч / Плановая*), назначением мастеров, сравнением фото «До/После», ручным вводом стоимости работ и оценкой качества.

2. **📦 Арендатор (`tenant`):**
   * **Мой склад:** просмотр одного или нескольких арендованных боксов, состава пакета обслуживания, даты очной встречи и скачивание PDF-договора.
   * **Счётчики (ЖКУ):** пакетная передача показаний по всем приборам с обязательной загрузкой фото (`JPG/PNG/WEBP`), отображение статуса и причины отклонения.
   * **Заявки:** подача обращений по 5 складским категориям (*Ремонт и инженерия, Ворота и погрузка, Клининг, Территория и снег, Санобработка*) с подсказкой по тарифу и отменой заявок в статусе «Новая».

3. **🔧 Рабочий / Исполнитель (`worker`):**
   * Мобильный карточный интерфейс задач: просмотр фото «До», взятие в работу, загрузка фото результата «После» с комментарием, отслеживание оценок в архиве.

---

## 🚀 Инструкция по запуску (Windows / macOS / Linux)

### Вариант 1. Самый быстрый — только Фронтенд (Демо-режим, БД не нужна)
Подойдёт, если нужно быстро посмотреть и протестировать весь интерфейс без установки Python и PostgreSQL.

**Требуется:** установленный [Node.js](https://nodejs.org/) (версия **18+**, рекомендуется **20 LTS**).

```bash
git clone https://github.com/KozulinaNadezhda/sklad-crm.git
cd sklad-crm/frontend
npm install
npm run dev
```
Откройте в браузере ссылку из терминала (обычно `http://localhost:5173/sklad-crm/`).  
Фронтенд автоматически определит отсутствие сервера и включит **«Автономный демо-режим»** (на экране входа доступны кнопки быстрого входа для всех 3 ролей).

---

### Вариант 2. Полный стек через Docker (БД + Бэкенд + Фронтенд)
Идеально, если установлен **Docker Desktop**, и не хочется ставить PostgreSQL вручную.

**1. Запустите PostgreSQL и FastAPI в первом терминале:**
```bash
cd sklad-crm/backend
docker compose up --build
```
*(Бэкенд поднимется на `http://localhost:8000`, Swagger: `http://localhost:8000/docs`).*

**2. Загрузите тестовые данные (во втором терминале, один раз):**
```bash
cd sklad-crm/backend
docker compose exec api python -m app.seed
# Либо загрузка таблицы Светы из Excel:
# docker compose exec api python -m app.import_xlsx tests/Testovye_dannye.xlsx --reset
```

**3. Запустите Фронтенд (в отдельном терминале):**
```bash
cd sklad-crm/frontend
cp .env.example .env      # На Windows PowerShell: copy .env.example .env
npm install
npm run dev
```

---

### Вариант 3. Полный стек локально без Docker (Python + PostgreSQL)

**Требуется:** Python **3.8–3.12**, PostgreSQL **14+**, Node.js **18+**.

#### Шаг 1. Подготовка баз данных в PostgreSQL (1 раз)
Откройте **pgAdmin** (PSQL Tool / Query Tool) или `psql` и выполните по одной строчке:
```sql
CREATE USER sklad WITH PASSWORD 'sklad' SUPERUSER;
CREATE DATABASE sklad OWNER sklad;
CREATE DATABASE sklad_test OWNER sklad;
```
*(Права `SUPERUSER` или доступ к расширениям нужны для индекса `btree_gist` на непересечение дат договоров).*

#### Шаг 2. Настройка и запуск Бэкенда (Терминал 1)
Перейдите в папку `backend/`:
```bash
cd sklad-crm/backend
```
Создайте `.env` из `.env.example` (на Windows: `copy .env.example .env`, на Mac/Linux: `cp .env.example .env`) и проверьте в нём `DATABASE_URL` и `CORS_ORIGINS`.

Создайте виртуальное окружение и установите зависимости:
* **На Windows (PowerShell):**
  ```powershell
  python -m venv .venv
  .venv\Scripts\activate
  pip install -r requirements-dev.txt
  ```
* **На macOS / Linux:**
  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -r requirements-dev.txt
  ```

Заполните базу данными (выберите **один** вариант):
```bash
# Вариант А — данные, 1:1 совпадающие с демо-фронтендом (логины: manager, tenant, worker):
python -m app.seed

# Вариант Б — импорт из Excel-таблицы заказчика (логины: manager, tenant3 и др.):
python -m app.import_xlsx tests/Testovye_dannye.xlsx --reset
```

Запустите сервер FastAPI:
```bash
uvicorn app.main:app --reload
```
Проверка: [http://localhost:8000/api/health](http://localhost:8000/api/health) $\rightarrow$ `{"status":"ok"}`, Swagger: [http://localhost:8000/docs](http://localhost:8000/docs).

#### Шаг 3. Настройка и запуск Фронтенда (Терминал 2)
```bash
cd sklad-crm/frontend
cp .env.example .env      # На Windows: copy .env.example .env
npm install
npm run dev
```
Откройте `http://localhost:5173/sklad-crm/`. В шапке сайта загорится зелёный индикатор **`БД ОНЛАЙН`**.

---

## 🔑 Демо-аккаунты для проверки

| Роль | Логин (`seed.py`) | Логин (`import_xlsx`) | Пароль |
| :--- | :--- | :--- | :--- |
| **Управляющий** | `manager` | `manager` | `manager123` |
| **Арендатор** | `tenant` | `tenant3` | `tenant123` |
| **Рабочий** | `worker` | `worker` *(если создан)* | `worker123` |

*(Также на экране входа и в шапке сайта работают быстрые кнопки переключения ролей).*

---

## 🧪 Автоматическое тестирование (59 тестов = 100% pass)

### 1. Backend API и БД (`pytest` — 23 теста)
Использует изолированную базу `sklad_test` (основная база `sklad` не затрагивается):
```bash
cd backend
# Активируйте .venv и выполните:
pytest
```

### 2. Frontend E2E-тесты (`Playwright` — 36 тестов)
Тестируют все кнопки, валидации форм, RBAC-защиту, сквозные сценарии, скорость отчёта ($\le 5$ сек) и мобильную вёрстку (`393×852`).  
⚠️ *Перед запуском E2E-тестов остановите локальный бэкенд (`uvicorn`), чтобы тесты работали на предсказуемом чистом состоянии демо-режима:*
```bash
cd frontend
npx playwright install chromium   # только при первом запуске
npx playwright test               # прогон всех 36 тестов (или --headed для просмотра в браузере)
npx playwright show-report        # открыть подробный HTML-отчёт в браузере
```

---

## 🛠 Решение частых проблем на разных компьютерах

1. **Windows PowerShell запрещает `.venv\Scripts\activate` (красная ошибка `PSSecurityException`):**  
   Выполните один раз: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` и повторите активацию.
2. **Команда `python -m app.import_xlsx ... --reset` зависает:**  
   Перед запуском `--reset` остановите работающий сервер `uvicorn` нажатием `Ctrl + C` (чтобы освободить блокировку таблиц PostgreSQL), выполните импорт и снова запустите `uvicorn`.
3. **В VS Code отображаются жёлтые предупреждения `Import "sqlalchemy" could not be resolved`:**  
   Нажмите `Ctrl + Shift + P` $\rightarrow$ `Python: Select Interpreter` $\rightarrow$ выберите интерпретатор внутри `backend/.venv`.
4. **На компьютере стоит Node.js старой версии (< 18) или ошибка `vite`:**  
   Установите актуальный [Node.js LTS (v20+)](https://nodejs.org/), удалите папку `frontend/node_modules` и заново выполните `npm install`.
5. **Ошибка генерации PDF на Linux без установленных шрифтов:**  
   Установите пакет `fonts-dejavu-core` (`sudo apt install fonts-dejavu-core`) или укажите путь к любому кириллическому `.ttf` в переменной `PDF_FONT_PATH` в `backend/.env`.

---

## 👥 Команда проекта

* **Козулина Надежда** — Тимлид, UI/UX-дизайн (Figma), Frontend-разработка (React), E2E-тестирование (Playwright), CI/CD
* **Андреева Светлана** — Системный аналитик (CJM, конкурентный анализ), подготовка миграционных данных, ПМИ и документация
* **Борков Владимир** — Архитектура БД (PostgreSQL), Backend-разработка (FastAPI, SQLAlchemy, PDF, `pytest`)v