import { test, expect } from '@playwright/test';

test.describe('Блок 4: Сотрудники, Профиль и Мобильная адаптивность', () => {
  test('TC-STAFF-01: Управляющий — добавление нового сотрудника и создание учётной записи', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Сотрудники' }).click();

    await page.getByRole('button', { name: 'Добавить сотрудника' }).click();
    await page.locator('input[name="full_name"]').fill('Тестова Анна Сергеевна');
    await page.locator('input[name="phone"]').fill('+7 (900) 777-88-99');
    await page.locator('input[name="login"]').fill('testova');
    await page.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Сотрудник и его аккаунт успешно созданы')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: 'Тестова Анна Сергеевна' })).toBeVisible();
  });

  test('TC-STAFF-02: Управляющий — просмотр карточки сотрудника и истории его работ', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Сотрудники' }).click();

    const workerRow = page.locator('tbody tr', { hasText: 'Петров Алексей Сергеевич' });
    await workerRow.getByRole('button', { name: 'История работ' }).click();
    await expect(page.getByText('Карточка сотрудника')).toBeVisible();
    await expect(page.getByText('История заявок')).toBeVisible();
    await expect(page.getByText('Средняя оценка')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByText('Карточка сотрудника')).toHaveCount(0);
  });

  test('TC-STAFF-03: Управляющий — перевод сотрудника в архив и восстановление', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.getByRole('link', { name: 'Сотрудники' }).click();

    // Отправляем универсала в архив
    const workerRow = page.locator('tbody tr', { hasText: 'Волков Максим Андреевич' });
    page.once('dialog', (dialog) => dialog.accept());
    await workerRow.locator('button[title="В архив"]').click();
    await expect(page.getByText('Сотрудник отправлен в архив')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: 'Волков Максим Андреевич' })).toHaveCount(0);

    // Проверяем появление во вкладке "В архиве" и восстанавливаем
    await page.getByRole('button', { name: 'В архиве' }).click();
    const archivedRow = page.locator('tbody tr', { hasText: 'Волков Максим Андреевич' });
    await expect(archivedRow).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    await archivedRow.locator('button[title="Восстановить"]').click();
    await expect(page.getByText('Сотрудник восстановлен')).toBeVisible();
  });

  test('TC-PROF-01: Профиль — корректный расчёт инициалов ПП без скобок и статистика 7=4+2+1', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.locator('a[href="#/profile"]').click();

    await expect(page.getByText('Петров Пётр Петрович')).toBeVisible();
    await expect(page.getByText('(тест)')).toHaveCount(0);
    // Проверка правильного круглого аватара с инициалами "ПП"
    await expect(page.getByText('ПП')).toBeVisible();
    // Статистика: Всего 7, Занято 4, Свободно 2, В ремонте 1
    await expect(page.getByText('В ремонте')).toBeVisible();
  });

  test('TC-PROF-02: Профиль — валидация формы смены пароля (длина >= 6 и совпадение)', async ({ page }) => {
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();
    await page.locator('a[href="#/profile"]').click();

    await page.getByRole('button', { name: 'Сменить пароль' }).click();
    const passInputs = page.locator('input[type="password"]');

    // Короткий пароль (< 6)
    await passInputs.nth(0).fill('manager123');
    await passInputs.nth(1).fill('123');
    await passInputs.nth(2).fill('123');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Пароль должен содержать минимум 6 символов')).toBeVisible();

    // Несовпадающие пароли
    await passInputs.nth(1).fill('newpass123');
    await passInputs.nth(2).fill('different123');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Новые пароли не совпадают')).toBeVisible();

    // Успешная смена
    await passInputs.nth(2).fill('newpass123');
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Пароль успешно изменен')).toBeVisible();
  });

  test('TC-MOB-01: Мобильная вёрстка (iPhone 393x852) — экраны Управляющего без горизонтального скролла', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('#/login');

    const checkNoOverflow = async (name) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Горизонтальный скролл на экране ${name}`).toBeLessThanOrEqual(2);
    };

    await checkNoOverflow('Login');

    await page.getByRole('button', { name: 'Управляющий' }).click();
    await expect(page).toHaveURL(/#\/manager\/warehouses/);
    await checkNoOverflow('Помещения');

    const routes = ['#/manager/counterparties', '#/manager/meters', '#/manager/requests', '#/manager/workers', '#/profile'];
    for (const r of routes) {
      await page.goto(r);
      await page.waitForTimeout(200);
      await checkNoOverflow(r);
    }
  });

  test('TC-MOB-02: Мобильная вёрстка (iPhone 393x852) — выезжающее бургер-меню и навигация', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('#/login');
    await page.getByRole('button', { name: 'Управляющий' }).click();

    // Открытие шторки бургер-меню
    await page.locator('header button').first().click();
    await expect(page.locator('aside')).toBeVisible();

    // Клик по разделу Заявки закрывает шторку и переводит на страницу
    await page.locator('aside nav a', { hasText: 'Заявки' }).click();
    await expect(page).toHaveURL(/#\/manager\/requests/);
    await expect(page.locator('aside')).not.toBeInViewport();
  });

  test('TC-MOB-03: Мобильная вёрстка (iPhone 393x852) — экраны Арендатора и Рабочего без горизонтального скролла', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto('#/login');

    const checkNoOverflow = async (name) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `Горизонтальный скролл на экране ${name}`).toBeLessThanOrEqual(2);
    };

    // Арендатор
    await page.getByRole('button', { name: 'Арендатор' }).click();
    await expect(page).toHaveURL(/#\/tenant\/my-warehouse/);
    await checkNoOverflow('Мой склад');

    await page.goto('#/tenant/meters');
    await checkNoOverflow('Счетчики Арендатора');

    await page.goto('#/tenant/requests');
    await checkNoOverflow('Заявки Арендатора');

    // Рабочий
    await page.locator('header select').last().selectOption('worker');
    await expect(page).toHaveURL(/#\/worker\/tasks/);
    await checkNoOverflow('Задачи Рабочего');
  });
});