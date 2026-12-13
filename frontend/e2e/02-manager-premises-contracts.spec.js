import { test, expect } from '@playwright/test';
import { Buffer } from 'node:buffer';

const VALID_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('Блок 2: Управляющий — Склады, Паспортизация, Договоры и P&L', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await expect(page).toHaveURL(/#\/manager\/warehouses/);
  });

  test('TC-SLA-01: Формирование сводного PDF-отчета укладывается в норматив <= 5 секунд', async ({ page }) => {
    const start = Date.now();
    await page.getByRole('button', { name: 'Скачать отчёт (PDF)' }).click();
    await expect(page.getByText(/Отчет сформирован/i)).toBeVisible();
    const duration = Date.now() - start;
    expect(duration).toBeLessThan(5000);
  });

  test('TC-PREM-01: Поиск складов по номеру и сброс фильтров реестра', async ({ page }) => {
    await page.getByPlaceholder('Поиск по номеру...').fill('А-101');
    await expect(page.locator('tbody tr')).toHaveCount(1);

    await page.getByRole('button', { name: 'Сбросить' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(7);
  });

  test('TC-PREM-02: Валидация при добавлении склада — блокировка нулевой площади', async ({ page }) => {
    await page.getByRole('button', { name: 'Добавить склад' }).click();
    await expect(page.getByText('Паспортизация нового склада')).toBeVisible();

    await page.locator('input[name="number"]').fill('Е-777');
    await page.locator('input[name="area"]').fill('0');
    await page.locator('input[name="ceiling_height"]').fill('6');
    await page.locator('input[name="gate_height"]').fill('4');
    await page.locator('input[name="floor_load"]').fill('3');

    await page.getByRole('button', { name: 'Сохранить склад' }).click();
    // Форма не должна закрыться при некорректных данных
    await expect(page.getByText('Паспортизация нового склада')).toBeVisible();
  });

  test('TC-PREM-03: Кнопка «Отмена» в модалке паспортизации закрывает окно без сохранения', async ({ page }) => {
    await page.getByRole('button', { name: 'Добавить склад' }).click();
    await page.locator('input[name="number"]').fill('ОТМЕНА-999');
    await page.getByRole('button', { name: 'Отмена' }).click();

    await expect(page.getByText('Паспортизация нового склада')).toHaveCount(0);
    await expect(page.getByText('ОТМЕНА-999')).toHaveCount(0);
  });

  test('TC-PREM-04: Успешное создание склада с новым комплексом, новым корпусом и счётчиком', async ({ page }) => {
    await page.getByRole('button', { name: 'Добавить склад' }).click();

    await page.locator('select[name="complex"]').selectOption('__NEW__');
    await page.locator('input[name="complex"]').fill('Логопарк «Запад»');
    await page.locator('select[name="building"]').selectOption('__NEW__');
    await page.locator('input[name="building"]').fill('6Е');
    await page.locator('input[name="number"]').fill('Е-777');
    await page.locator('input[name="area"]').fill('420');
    await page.locator('input[name="ceiling_height"]').fill('7');
    await page.locator('input[name="gate_height"]').fill('4.5');
    await page.locator('input[name="floor_load"]').fill('4');

    await page.getByText('Сразу привязать прибор учета').click();
    await page.getByPlaceholder('Э-123456').fill('Э-777999');
    await page.getByRole('button', { name: 'Сохранить склад' }).click();

    await expect(page.getByText('Склад успешно добавлен')).toBeVisible();

    // Проверяем появление комплекса в селекторе шапки
    const complexSelect = page.locator('header select').first();
    await expect(complexSelect.locator('option', { hasText: 'Логопарк «Запад»' })).toHaveCount(1);
  });

  test('TC-CARD-01: Привязка дополнительного счётчика внутри карточки склада', async ({ page }) => {
    await page.getByPlaceholder('Поиск по номеру...').fill('А-101');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Открыть' }).click();

    await page.getByRole('button', { name: 'Добавить' }).click();
    await page.getByPlaceholder('Серийный номер').fill('В-888111');
    await page.getByRole('button', { name: 'Привязать' }).click();
    await expect(page.getByText('В-888111')).toBeVisible();
  });

  test('TC-CARD-02: Вывод склада из статуса «Ремонт» в статус «Свободен»', async ({ page }) => {
    await page.getByPlaceholder('Поиск по номеру...').fill('Б-15');
    const row = page.locator('tbody tr').first();
    await expect(row.getByText('Ремонт')).toBeVisible();
    await expect(row.getByText('Оформить')).toHaveCount(0); // В ремонте оформлять нельзя

    await row.getByRole('button', { name: 'Открыть' }).click();
    await expect(page.getByText('Помещение на ремонте')).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Вернуть в статус «Свободен»' }).first().click();

    await expect(page.getByText('Оформление договора')).toBeVisible();
    await page.getByRole('link').first().click();
    await page.getByPlaceholder('Поиск по номеру...').fill('Б-15');
    await expect(page.locator('tbody tr').first().getByText('Свободен')).toBeVisible();
  });

  test('TC-TENANT-01: Валидация формы нового арендатора (телефон 11 цифр и ИНН)', async ({ page }) => {
    await page.getByPlaceholder('Поиск по номеру...').fill('В-5');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Открыть' }).click();

    await page.getByRole('button', { name: '+ Новый' }).click();
    await expect(page.getByText('Добавление нового арендатора')).toBeVisible();

    // Неполный телефон
    await page.locator('input[name="name"]').fill('«ТестЛогистик»');
    await page.locator('input[name="inn"]').fill('7701234567');
    await page.locator('input[name="legal_address"]').fill('г. Москва, ул. Тестовая, 1');
    await page.locator('input[name="contact_name"]').fill('Тестов Тест');
    await page.locator('input[name="phone"]').fill('99912345');
    await page.locator('input[name="email"]').fill('test@test.ru');
    await page.getByRole('button', { name: 'Сохранить арендатора' }).click();
    await expect(page.getByText('Введите корректный номер телефона из 11 цифр')).toBeVisible();

    // Неверная длина ИНН
    await page.locator('input[name="phone"]').fill('9991234567');
    await page.locator('input[name="inn"]').fill('12345');
    await page.getByRole('button', { name: 'Сохранить арендатора' }).click();
    await expect(page.getByText(/ИНН для ООО должен содержать ровно 10 цифр/)).toBeVisible();

    // Корректный ввод
    await page.locator('input[name="inn"]').fill('7701999888');
    await page.getByRole('button', { name: 'Сохранить арендатора' }).click();
    await expect(page.getByText('Новый арендатор успешно добавлен')).toBeVisible();
  });

  test('TC-CONTRACT-01: Предупреждение о ненадёжности при выборе арендатора из ЧС', async ({ page }) => {
    await page.getByPlaceholder('Поиск по номеру...').fill('В-5');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Открыть' }).click();

    const tenantSelect = page.locator('div:has(> label:has-text("Арендатор")) select');
    await tenantSelect.selectOption('t3'); // ИП Иванов (в чёрном списке)
    await expect(page.getByText(/Внимание!.*черном списке/i)).toBeVisible();
  });

  test('TC-CONTRACT-02: Валидация дат — дата окончания не может быть раньше начала', async ({ page }) => {
    await page.getByPlaceholder('Поиск по номеру...').fill('В-5');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Открыть' }).click();

    const tenantSelect = page.locator('div:has(> label:has-text("Арендатор")) select');
    await tenantSelect.selectOption('t1');

    const dateFromInput = page.locator('div:has(> label:has-text("Срок действия (с)")) input');
    const dateToInput = page.locator('div:has(> label:has-text("Срок действия (по)")) input');
    const rateInput = page.locator('div:has(> label:has-text("Арендная ставка")) input');

    await dateFromInput.fill('2026-12-01');
    await dateToInput.fill('2026-11-01');
    await rateInput.fill('100000');
    await page.getByRole('button', { name: 'Сохранить черновик' }).click();

    await expect(page.getByText('Дата окончания договора должна быть позже даты начала')).toBeVisible();
  });

  test('TC-CONTRACT-03: Заселение склада (активация) увеличивает P&L, а расторжение освобождает склад', async ({ page }) => {
    await page.getByPlaceholder('Поиск по номеру...').fill('В-5');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Открыть' }).click();

    const tenantSelect = page.locator('div:has(> label:has-text("Арендатор")) select');
    await tenantSelect.selectOption('t1');

    await page.locator('div:has(> label:has-text("Срок действия (с)")) input').fill('2026-01-01');
    await page.locator('div:has(> label:has-text("Срок действия (по)")) input').fill('2027-01-01');
    await page.locator('div:has(> label:has-text("Арендная ставка")) input').fill('100000');

    // Переводим в Действует
    const statusSelect = page.locator('div:has(> label:has-text("Статус договора")) select');
    await statusSelect.selectOption('active');

    // Загрузка скана оригинала и активация
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: 'scan_ok.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER });
    await page.getByRole('button', { name: 'Заселить и активировать' }).click();
    await expect(page.getByText('Договор активен')).toBeVisible();

    // Проверяем увеличение доходов P&L (было 350 000 -> стало 450 000)
    await page.getByRole('link', { name: 'Помещения' }).click();
    await expect(page.getByText('450 000')).toBeVisible();

    // Расторжение договора
    await page.getByPlaceholder('Поиск по номеру...').fill('В-5');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Открыть' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Расторгнуть договор' }).click();
    await expect(page.getByText('Договор расторгнут. Склад свободен.')).toBeVisible();
  });
});