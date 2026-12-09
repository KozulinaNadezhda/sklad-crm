# СкладCRM - backend

Backend проекта на FastAPI, SQLAlchemy и PostgreSQL. 

## Требования

- Python 3.8 или новее (рекомендуется 3.11/3.12)
- PostgreSQL установлен и запущен
- Базы `sklad` и `sklad_test`, пользователь `sklad` уже созданы

## Однократная настройка

1. В корне backend создайте `.env` на основе `.env.example` 
2. Проверьте строку подключения:

```env
DATABASE_URL=postgresql+psycopg://sklad:sklad@localhost:5432/sklad
```


3. Установите зависимости:

```powershell
pip install -r requirements-dev.txt
```

## Запуск backend локально (Windows / PyCharm)

В терминале PyCharm из корневой папки:

```powershell
.venv\Scripts\activate
uvicorn app.main:app --reload
```

Откройте:

- Swagger: http://localhost:8000/docs
- Проверка: http://localhost:8000/api/health

Ожидаемый ответ проверки: `{"status":"ok"}`.

## Импорт Excel и тесты

Импорт выполняется только когда нужно заново загрузить демонстрационные данные:

```powershell
python -m app.import_xlsx tests/Testovye_dannye.xlsx --reset
```

**Внимание:** параметр `--reset` удаляет и пересоздаёт таблицы в основной базе `sklad`, после чего загружает Excel. Не запускайте команду без необходимости, если в базе есть нужные данные.

Автотесты используют отдельную базу `sklad_test`, а не основную `sklad`:

```powershell
pytest
```

Тесты пересоздают таблицы и данные в `sklad_test`.





## Сводный PDF-отчёт

Для скачивания сводного отчёта управляющий может вызвать:

```http
GET /api/finance/report/pdf
GET /api/finance/report/pdf?month=2026-12
GET /api/finance/report/pdf?month=2026-12&complex=Логопарк%20«Высота»
```

Ответ — PDF-файл. Параметр `month` необязательный (по умолчанию текущий месяц), `complex` необязательный (по умолчанию все комплексы). Доступ только для роли `manager`.
