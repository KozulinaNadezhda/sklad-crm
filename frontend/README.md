# 🎨 СкладCRM — Frontend (React + Vite + Tailwind CSS + PWA)

Клиентская часть веб-платформы «СкладCRM». Поддерживает работу в **двух режимах**:
1. **Живой режим (`БД ОНЛАЙН`):** полное взаимодействие с FastAPI-сервером и базой PostgreSQL (JWT-авторизация, загрузка фото и сканов, генерация и скачивание реальных PDF).
2. **Автономный демо-режим (`ДЕМО`):** автоматический фолбэк на локальные реактивные данные (`src/data/mockData.js`), если сервер недоступен (например, на GitHub Pages). При обновлении страницы (`F5`) в демо-режиме состояние сбрасывается к исходному.

---

## 💻 Требования

* **Node.js** версии **18.0** или выше (рекомендуется **20 LTS**). Проверить: `node -v`.
* **npm** версии **9+** (устанавливается вместе с Node.js).

---

## ⚙️ Первичная настройка и запуск

1. Перейдите в папку фронтенда:
   ```bash
   cd frontend
   ```
2. Установите зависимости:
   ```bash
   npm install
   ```
3. Создайте файл переменных окружения `.env` (на основе `.env.example`):
   * **macOS / Linux:** `cp .env.example .env`
   * **Windows PowerShell:** `copy .env.example .env`
   
   Содержимое `.env`:
   ```env
   VITE_API_URL=http://localhost:8000
   ```
   *(Если бэкенд запущен на другом адресе или порту — укажите его здесь без слэша на конце).*

4. Запустите локальный сервер разработки:
   ```bash
   npm run dev
   ```
5. Откройте в браузере адрес, который появится в терминале:
   `http://localhost:5173/sklad-crm/`

> **Важно:** из-за настройки `base: '/sklad-crm/'` в `vite.config.js` локальный сайт открывается именно с префиксом `/sklad-crm/`.

---

## 📁 Архитектура `frontend/src/`

```text
frontend/
├── public/
│   ├── icon.svg                      # Векторная иконка PWA и favicon
│   └── manifest.json                 # PWA-манифест (относительные пути для GitHub Pages)
├── e2e/                              # 36 сквозных автотестов Playwright
│   ├── 01-auth-and-rbac.spec.js
│   ├── 02-manager-premises-contracts.spec.js
│   ├── 03-meters-requests-e2e.spec.js
│   └── 04-staff-profile-and-mobile.spec.js
├── src/
│   ├── api/client.js                 # HTTP-клиент (Bearer JWT, uploadFile, downloadBlob, fetchFileObjectUrl)
│   ├── context/
│   │   ├── AuthContext.jsx           # Авторизация, проверка /api/health, normalizeUser, switchRole
│   │   ├── AppContext.jsx            # Глобальное состояние, ролевая загрузка данных, расчёт P&L
│   │   └── ToastContext.jsx          # Всплывающие уведомления
│   ├── components/
│   │   ├── layout/                   # AppLayout (закреплённые Header и Sidebar), ProtectedRoute
│   │   ├── ui/                       # UI-кит (Button, Badge, Modal, Table, ProtectedImage и др.)
│   │   └── domain/                   # Бизнес-компоненты (ContractBlock, TenantForm, RequestModal и др.)
│   ├── pages/
│   │   ├── LoginPage.jsx             # B2B-авторизация + быстрый демо-вход
│   │   ├── ProfilePage.jsx           # Профиль для всех 3 ролей
│   │   ├── manager/                  # Помещения, Карточка, Контрагенты, Счётчики, Заявки, Сотрудники
│   │   ├── tenant/                   # Мой склад, Передача счётчиков, Заявки
│   │   └── worker/                   # Мобильный экран задач рабочего
│   ├── data/mockData.js              # Тестовые данные для автономного демо-режима
│   └── utils/                        # constants.js (единые статусы/enums) и format.js
├── playwright.config.js
└── vite.config.js
```

---

## 📜 Основные команды (`npm scripts` и тесты)

| Команда | Описание |
| :--- | :--- |
| `npm run dev` | Запуск локального dev-сервера (Vite HMR) |
| `npm run build` | Сборка оптимизированного бандла для продакшена в папку `dist/` |
| `npm run preview` | Локальный предпросмотр собранного `dist/` |
| `npm run lint` | Проверка кода линтером ESLint |
| `npx playwright test` | Запуск всех 36 E2E-тестов в фоновом режиме |
| `npx playwright test --headed` | Запуск E2E-тестов с открытым окном браузера Chrome |
| `npx playwright show-report` | Открытие интерактивного HTML-отчёта последнего прогона тестов |

---

## 🧪 Особенности запуска E2E-тестов (Playwright)

1. При самом первом запуске на новом компьютере установите браузер Chromium для Playwright:
   ```bash
   npx playwright install chromium
   ```
2. **Обязательно остановите локальный бэкенд (`uvicorn`) перед запуском тестов!** Тесты проверяют детерминированные сценарии (включая валидации, расчёты P&L и мобильную вёрстку `393×852`) в автономном демо-режиме на данных `mockData.js`.
3. Playwright сам автоматически запустит `npm run dev` перед тестами (если порт `5173` ещё не занят).

---

## 📱 Мобильная адаптация, PWA и GitHub Pages

* **Роутинг:** используется `HashRouter` (`/#/login`, `/#/manager/warehouses`), что гарантирует отсутствие ошибок `404` при обновлении страниц на статическом хостинге GitHub Pages.
* **PWA:** сайт поддерживает установку на смартфон и ПК («Добавить на экран Домой» / кнопка установки в адресной строке Chrome). Пути в `index.html` и `manifest.json` относительные (`./icon.svg`, `./manifest.json`) для корректной работы под `/sklad-crm/`.
* **Адаптивность:** на экранах `< 768px` боковое меню сворачивается в выезжающую шторку, а таблицы переключаются в мобильный карточный режим (`md:hidden`).
* **Деплой:** выполняется автоматически через GitHub Actions (`.github/workflows/deploy.yml`) при каждом `push` в ветку `main`.

---

## 🛠 Возможные проблемы при локальном запуске

1. **Красный экран `[plugin:vite:import-analysis]` или ошибка отсутствующих модулей:**  
   Убедитесь, что вы находитесь именно в папке `frontend/` (не в корне репозитория!) и выполнили `npm install`.
2. **Порт `5173` уже занят другим приложением:**  
   Закройте старый терминал или запустите `npm run dev -- --port 5174` (при тестировании с живым бэкендом добавьте новый порт в `CORS_ORIGINS` в `backend/.env`).
3. **Загруженные фото с бэкенда не отображаются (401 Unauthorized):**  
   Эндпоинт `/api/files/{id}` защищён JWT-токеном; для картинок с сервера используйте компонент `src/components/ui/ProtectedImage.jsx` вместо обычного `<img>`.
4. **Не запускается `npm` или старая версия Node.js:**  
   Установите **Node.js 20 LTS** с официального сайта `nodejs.org` и перезапустите VS Code.