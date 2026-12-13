import { test, expect } from '@playwright/test';

test.describe('Блок 1: Авторизация, Навигация и Контроль доступа (RBAC)', () => {
  test('TC-AUTH-01: Экран логина B2B — отсутствие саморегистрации и наличие демо-доступа', async ({ page }) => {
    await page.goto('#/login');
    await expect(page.getByRole('heading', { name: 'Вход в СкладCRM' })).toBeVisible();
    // Проверка B2B-правила: открытой регистрации с улицы нет
    await expect(page.getByText('Зарегистрироваться')).toHaveCount(0);
    await expect(page.getByText('Забыли пароль?')).toBeVisible();
    await expect(page.getByText('Быстрый демо-доступ')).toBeVisible();
  });

  test('TC-AUTH-02: Демо-вход Управляющего перенаправляет в реестр складов', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await expect(page).toHaveURL(/#\/manager\/warehouses/);
    await expect(page.getByRole('heading', { name: 'Складские помещения' })).toBeVisible();
  });

  test('TC-AUTH-03: Демо-вход Арендатора перенаправляет в кабинет клиента', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Арендатор' }).click();
    await expect(page).toHaveURL(/#\/tenant\/my-warehouse/);
    await expect(page.getByRole('heading', { name: 'Мои арендованные помещения' })).toBeVisible();
  });

  test('TC-AUTH-04: Демо-вход Рабочего перенаправляет в задачи исполнителя', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Рабочий' }).click();
    await expect(page).toHaveURL(/#\/worker\/tasks/);
    await expect(page.getByText('Ваши задачи на сегодня')).toBeVisible();
  });

  test('TC-NAV-01: Переключатель ролей в шапке работает в 1 клик между всеми 3 ролями', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();

    // Переход на Арендатора
    await page.locator('header').getByRole('button', { name: 'Арендатор' }).click();
    await expect(page).toHaveURL(/#\/tenant\/my-warehouse/);

    // Переход на Рабочего
    await page.locator('header').getByRole('button', { name: 'Рабочий' }).click();
    await expect(page).toHaveURL(/#\/worker\/tasks/);

    // Возврат на Управляющего
    await page.locator('header').getByRole('button', { name: 'Управляющий' }).click();
    await expect(page).toHaveURL(/#\/manager\/warehouses/);
  });

  test('TC-RBAC-01: Арендатор не имеет доступа к панелям Управляющего и Рабочего', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Арендатор' }).click();

    // Попытка зайти к Управляющему блокируется и возвращает в кабинет Арендатора
    await page.goto('#/manager/warehouses');
    await expect(page).toHaveURL(/#\/tenant\/my-warehouse/);

    await page.goto('#/manager/counterparties');
    await expect(page).toHaveURL(/#\/tenant\/my-warehouse/);

    // Попытка зайти к Рабочему блокируется
    await page.goto('#/worker/tasks');
    await expect(page).toHaveURL(/#\/tenant\/my-warehouse/);
  });

  test('TC-RBAC-02: Рабочий не имеет доступа к складам и кабинету Арендатора', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Рабочий' }).click();

    await page.goto('#/manager/warehouses');
    await expect(page).toHaveURL(/#\/worker\/tasks/);

    await page.goto('#/tenant/my-warehouse');
    await expect(page).toHaveURL(/#\/worker\/tasks/);
  });

  test('TC-SYS-01: Отсутствие критических ошибок консоли при переходе между разделами', async ({ page }) => {
    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Контрагенты' }).click();
    await page.getByRole('link', { name: 'Счетчики' }).click();
    await page.getByRole('link', { name: 'Заявки' }).click();

    expect(consoleErrors).toEqual([]);
  });
});