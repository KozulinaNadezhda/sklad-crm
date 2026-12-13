import { test, expect } from '@playwright/test';
import { Buffer } from 'node:buffer';

const VALID_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

test.describe('Блок 3: Счётчики ЖКУ и Заявки (Арендатор -> Управляющий -> Рабочий)', () => {
  test('TC-METER-01: Валидация Арендатора — запрет отправки показаний без прикрепления фото', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Арендатор' }).click();
    await page.getByRole('link', { name: 'Счетчики' }).click();

    const rejectedCard = page.locator('div.bg-white.rounded-xl', { hasText: 'Э-445566' });
    await expect(rejectedCard.getByText('Отклонено', { exact: true })).toBeVisible();

    await rejectedCard.getByPlaceholder('Введите значение').fill('900');
    await rejectedCard.getByRole('button', { name: 'Отправить исправленное' }).click();
    await expect(page.getByText('Прикрепите фото счётчика (это обязательное поле)')).toBeVisible();
  });

  test('TC-METER-02: Валидация Арендатора — запрет недопустимого формата файла (.txt)', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Арендатор' }).click();
    await page.getByRole('link', { name: 'Счетчики' }).click();

    const rejectedCard = page.locator('div.bg-white.rounded-xl', { hasText: 'Э-445566' });
    const fileInput = rejectedCard.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: 'doc.txt', mimeType: 'text/plain', buffer: Buffer.from('not-an-image') });
    await expect(page.getByText('Допустимы только изображения формата JPG, PNG или WEBP')).toBeVisible();
  });

  test('TC-METER-03: Повторная отправка отклонённого счётчика переводит статус в «Ожидает проверки»', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Арендатор' }).click();
    await page.getByRole('link', { name: 'Счетчики' }).click();

    const rejectedCard = page.locator('div.bg-white.rounded-xl', { hasText: 'Э-445566' });
    const fileInput = rejectedCard.locator('input[type="file"]');
    await rejectedCard.getByPlaceholder('Введите значение').fill('900');
    await fileInput.setInputFiles({ name: 'meter.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER });
    await rejectedCard.getByRole('button', { name: 'Отправить исправленное' }).click();

    await expect(rejectedCard.getByText('Передано на проверку: 900 кВт·ч')).toBeVisible();
  });

  test('TC-METER-04: Приёмка показаний Управляющим — данные отображаются без прочерков', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Счетчики' }).click();

    // Проверяем наличие корректных данных в первой строке ожидающих проверки
    const pendingRow = page.locator('tbody tr', { hasText: 'Э-998877' }).first();
    await expect(pendingRow).toContainText('А-102');
    await expect(pendingRow).toContainText('ООО «Альфа-Логистик»');
    await expect(pendingRow).toContainText('1 500');
    await expect(pendingRow).toContainText('1 750');

    // Открываем фото и принимаем показание
    await pendingRow.getByRole('button', { name: 'Фото' }).click();
    await expect(page.getByRole('button', { name: 'Принять показания' })).toBeVisible();
    await page.getByRole('button', { name: 'Принять показания' }).click();
    await expect(page.getByText('Показания успешно приняты').first()).toBeVisible();
  });

  test('TC-METER-05: Отклонение показаний Управляющим с обязательным указанием причины отказа', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Счетчики' }).click();

    const pendingRow = page.locator('tbody tr', { hasText: 'Э-778899' }).first();
    await pendingRow.locator('button[title="Отклонить"]').click();
    await expect(page.getByText('Отклонение показаний')).toBeVisible();

    await page.getByText('Нечёткое фото, не видны цифры').click();
    await page.getByRole('button', { name: 'Отклонить' }).last().click();
    await expect(page.getByText('Показания отклонены').first()).toBeVisible();
  });

  test('TC-REQ-01: Создание сервисной заявки Арендатором (выбор категории и срочности)', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Арендатор' }).click();
    await page.getByRole('link', { name: 'Заявки' }).click();

    // Валидация формата файла
    const tenantFile = page.locator('input[type="file"]');
    await tenantFile.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('bad') });
    await expect(page.getByText('Допустимы только изображения формата JPG, PNG или WEBP')).toBeVisible();

    // Заполнение формы
    await page.locator('select[name="category"]').selectOption('Клининг');
    await page.locator('select[name="urgency"]').selectOption('Аварийная');
    await page.locator('input[name="title"]').fill('Срочная уборка бокса после дождя');
    await page.locator('textarea[name="description"]').fill('Залило пол около ворот, нужна уборка');
    await tenantFile.setInputFiles({ name: 'problem.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER });
    await page.getByRole('button', { name: 'Отправить заявку' }).click();

    await expect(page.getByText('Заявка успешно отправлена').first()).toBeVisible();
  });

  test('TC-REQ-02: Отмена ошибочной заявки Арендатором в статусе «Новая»', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Арендатор' }).click();
    await page.getByRole('link', { name: 'Заявки' }).click();

    await page.locator('input[name="title"]').fill('Заявка создана случайно');
    await page.locator('textarea[name="description"]').fill('Отменяем');
    await page.getByRole('button', { name: 'Отправить заявку' }).click();
    await expect(page.getByText('Заявка успешно отправлена').first()).toBeVisible();

    const cancelRow = page.locator('tbody tr', { hasText: 'Заявка создана случайно' });
    page.once('dialog', (dialog) => dialog.accept());
    await cancelRow.getByRole('button', { name: 'Отменить' }).click();
    await expect(cancelRow.getByText('Отменена')).toBeVisible();
  });

  test('TC-REQ-03: Управляющий — заявки со статусом «Новая» идут первыми, короткий ID', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Заявки' }).click();

    // Заявка со статусом "Новая" отображается первой
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow.getByText('Новая')).toBeVisible();

    // Создание заявки Управляющим без мастера -> создаётся со статусом "Новая"
    await page.getByRole('button', { name: 'Создать заявку' }).click();
    await page.locator('select[name="premises_id"]').selectOption('p1');
    await page.locator('input[name="title"]').fill('Проверка освещения А-101');
    await page.locator('textarea[name="description"]').fill('Проверить щиток');
    await page.getByRole('button', { name: 'Создать заявку' }).last().click();

    await expect(page.getByText('Заявка успешно создана').first()).toBeVisible();
    const createdRow = page.locator('tbody tr', { hasText: 'Проверка освещения А-101' });
    await expect(createdRow.getByText('Новая')).toBeVisible();
    await expect(createdRow).toContainText(/^req\d{1,3}/);
  });

  test('TC-REQ-04: Полный сквозной цикл заявки (Назначение мастера -> Сдача с фото -> Приёмка 5★ и P&L)', async ({ page }) => {
    // 1. Управляющий назначает мастера Петрова на заявку "Стучит вентиляция"
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Заявки' }).click();

    const ventRow = page.locator('tbody tr', { hasText: 'Стучит вентиляция' });
    await ventRow.getByRole('button', { name: 'Посмотреть' }).click();

    const workerSelect = page.locator('div:has(> label:has-text("Назначенный исполнитель")) select');
    await workerSelect.selectOption('w1'); // Петров Алексей
    await page.getByRole('button', { name: 'Сохранить данные' }).click();
    await expect(ventRow.getByText('В работе')).toBeVisible();

    // 2. Рабочий заходит и сдаёт работу с фото результата
    await page.locator('header').getByRole('button', { name: 'Рабочий' }).click();
    const taskCard = page.locator('div.bg-white.rounded-xl', { hasText: 'Стучит вентиляция' });
    await expect(taskCard).toBeVisible();

    await taskCard.locator('input[type="file"]').setInputFiles({ name: 'fixed.png', mimeType: 'image/png', buffer: VALID_PNG_BUFFER });
    await taskCard.getByPlaceholder('Комментарий к работе (что сделали)...').fill('Заменил подшипник вытяжки');
    await taskCard.getByRole('button', { name: '✓ Отправить на проверку' }).click();
    await expect(taskCard.getByText('Отправлено на проверку')).toBeVisible();

    // 3. Управляющий принимает работу, ставит 5★ и стоимость 8 000 ₽
    await page.locator('header').getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Заявки' }).click();
    const checkingRow = page.locator('tbody tr', { hasText: 'Стучит вентиляция' });
    await expect(checkingRow.getByText('На проверке')).toBeVisible();
    await checkingRow.getByRole('button', { name: 'Проверить' }).click();

    await page.getByPlaceholder('Например: 15000').fill('8000');
    await page.locator('div:has(> label:has-text("Оценка качества")) button').nth(4).click(); // 5 звёзд
    await page.getByRole('button', { name: 'Принять и оценить' }).click();
    await expect(checkingRow.getByText('Выполнено')).toBeVisible();

    // 4. Проверяем пересчёт расходов в P&L (было 17 000 -> стало 25 000)
    await page.getByRole('link', { name: 'Помещения' }).click();
    await expect(page.locator('div', { has: page.getByText('Расходы (Ремонты по заявкам)') }).last().locator('h3')).toHaveText('25 000 ₽');
  });
});