// ============================================================================
// НАЧАЛЬНЫЕ (МОКОВЫЕ) ДАННЫЕ ДЛЯ ДЕМОНСТРАЦИИ
// ============================================================================

export const initialPremises = [
  { id: 'p1', complex: 'Логопарк «Север»', address: 'Московская обл., г. Химки, ул. Ленинградская, 15', building: 'Корпус А', number: 'А-101', area: 500, ceiling_height: 12, gate_height: 6, floor_load: 5, temp_mode: 'standard', status: 'Свободен', contract: null },
  { id: 'p2', complex: 'Логопарк «Север»', address: 'Московская обл., г. Химки, ул. Ленинградская, 15', building: 'Корпус А', number: 'А-102', area: 300, ceiling_height: 10, gate_height: 4, floor_load: 4, temp_mode: 'standard', status: 'Занят', contract: 'c1' },
  { id: 'p3', complex: 'Логопарк «Север»', address: 'Московская обл., г. Химки, ул. Ленинградская, 15', building: 'Корпус Б', number: 'Б-201', area: 200, ceiling_height: 8, gate_height: 3, floor_load: 3, temp_mode: 'cool', status: 'Занят', contract: 'c2' },
  { id: 'p4', complex: 'Логопарк «Юг»', address: 'Московская обл., г. Домодедово, промзона «Юг», 4', building: 'Корпус А', number: 'А-10', area: 400, ceiling_height: 10, gate_height: 5, floor_load: 4, temp_mode: 'standard', status: 'Занят', contract: 'c3' },
  { id: 'p5', complex: 'Логопарк «Юг»', address: 'Московская обл., г. Домодедово, промзона «Юг», 4', building: 'Корпус Б', number: 'Б-15', area: 150, ceiling_height: 6, gate_height: 3, floor_load: 2, temp_mode: 'freezer', status: 'Ремонт', contract: null },
  { id: 'p6', complex: 'Логопарк «Юг»', address: 'Московская обл., г. Домодедово, промзона «Юг», 4', building: 'Корпус В', number: 'В-5', area: 250, ceiling_height: 9, gate_height: 4, floor_load: 3, temp_mode: 'standard', status: 'Свободен', contract: null },
  { id: 'p7', complex: 'Логопарк «Север»', address: 'Московская обл., г. Химки, ул. Ленинградская, 15', building: 'Корпус В', number: 'В-302', area: 100, ceiling_height: 6, gate_height: 3, floor_load: 2, temp_mode: 'standard', status: 'Занят', contract: 'c4' },
];

export const initialTenants = [
  { id: 't1', name: 'ООО «Альфа-Логистик»', type: 'ООО', inn: '7701234567', kpp: '770101001', legal_address: 'г. Москва, ул. Складская, д. 1', contact_name: 'Иванов Иван Иванович', phone: '+7 (999) 123-45-67', email: 'ivanov@alfalogistic.ru', reliability_status: 'Благонадежный / Рекомендован', debt_amount: 0, rental_history: [{ premises_id: 'p2', date_from: '2025-01-01', date_to: '2025-12-31' }, { premises_id: 'p3', date_from: '2025-03-01', date_to: null }] },
  { id: 't2', name: 'ООО «Бета-Трейд»', type: 'ООО', inn: '7712345678', kpp: '771201001', legal_address: 'г. Москва, пр-т Мира, д. 50', contact_name: 'Смирнов Алексей', phone: '+7 (999) 765-43-21', email: 'smirnov@betatrade.ru', reliability_status: 'Есть задержки оплаты', debt_amount: 15000, rental_history: [{ premises_id: 'p4', date_from: '2025-05-01', date_to: null }] },
  { id: 't3', name: 'ИП Иванов Петр Сергеевич', type: 'ИП', inn: '770512345678', kpp: '', legal_address: 'г. Москва, ул. Тверская, д. 10, кв. 5', contact_name: 'Иванов Петр', phone: '+7 (916) 000-11-22', email: 'petr.ivanov@mail.ru', reliability_status: 'В черном списке / Не заселять', debt_amount: 45000, rental_history: [{ premises_id: 'p1', date_from: '2024-01-01', date_to: '2024-11-01' }] },
  { id: 't4', name: 'ООО «Гамма-Строй»', type: 'ООО', inn: '7798765432', kpp: '779801001', legal_address: 'г. Москва, ул. Строителей, д. 8', contact_name: 'Сидоров Олег', phone: '+7 (926) 555-66-77', email: 'sidorov@gammastroy.ru', reliability_status: 'Благонадежный / Рекомендован', debt_amount: 0, rental_history: [{ premises_id: 'p7', date_from: '2025-06-01', date_to: null }] },
];

export const initialContracts = [
  { id: 'c1', number: 'Д-2025/01', premises_id: 'p2', tenant_id: 't1', date_from: '2025-01-01', date_to: '2025-12-31', rate_rub_month: 120000, status: 'active', meeting_date: '2024-12-25T10:00', signed_scan_name: 'scan_contract_1.pdf', service_package: 'comfort' },
  { id: 'c2', number: 'Д-2025/02', premises_id: 'p3', tenant_id: 't1', date_from: '2025-03-01', date_to: '2026-02-28', rate_rub_month: 80000, status: 'active', meeting_date: '2025-02-20T14:30', signed_scan_name: 'scan_contract_2.pdf', service_package: 'basic' },
  { id: 'c3', number: 'Д-2025/03', premises_id: 'p4', tenant_id: 't2', date_from: '2025-05-01', date_to: '2026-04-30', rate_rub_month: 150000, status: 'active', meeting_date: '2025-04-25T11:00', signed_scan_name: 'scan_contract_3.pdf', service_package: 'service_360' },
  { id: 'c4', number: 'Д-2025/04', premises_id: 'p7', tenant_id: 't4', date_from: '2025-06-01', date_to: '2026-05-31', rate_rub_month: 45000, status: 'signing_scheduled', meeting_date: '2025-05-28T15:00', signed_scan_name: null, service_package: 'basic' },
  { id: 'c5', number: 'Д-2025/05', premises_id: 'p1', tenant_id: 't3', date_from: '2025-08-01', date_to: '2026-07-31', rate_rub_month: 160000, status: 'draft', meeting_date: null, signed_scan_name: null, service_package: 'comfort' },
];

export const initialMeters = [
  { id: 'm1', premises_id: 'p2', type: 'Электричество', serial_number: 'Э-998877' },
  { id: 'm2', premises_id: 'p2', type: 'Вода', serial_number: 'В-112233' },
  { id: 'm3', premises_id: 'p3', type: 'Электричество', serial_number: 'Э-445566' },
  { id: 'm4', premises_id: 'p4', type: 'Электричество', serial_number: 'Э-778899' },
  { id: 'm5', premises_id: 'p4', type: 'Отопление', serial_number: 'Т-554433' },
];

export const initialReadings = [
  { id: 'r1', meter_id: 'm1', date: '2026-03-01', previous_value: 1500, current_value: 1750, status: 'Ожидает проверки', rejection_reason: null, photo_url: 'placeholder', tenant_id: 't1' },
  { id: 'r2', meter_id: 'm2', date: '2026-03-01', previous_value: 120, current_value: 135, status: 'Принято', rejection_reason: null, photo_url: 'placeholder', tenant_id: 't1' },
  { id: 'r3', meter_id: 'm3', date: '2026-03-01', previous_value: 800, current_value: 820, status: 'Отклонено', rejection_reason: 'Фото нечеткое, цифры не видны', photo_url: 'placeholder', tenant_id: 't1' },
  { id: 'r4', meter_id: 'm4', date: '2026-03-02', previous_value: 3200, current_value: 3400, status: 'Ожидает проверки', rejection_reason: null, photo_url: 'placeholder', tenant_id: 't2' }
];

export const initialWorkers = [
  { id: 'w1', full_name: 'Петров Алексей Сергеевич', specialty: 'Сантехник', phone: '+7 (900) 111-22-33', is_active: true },
  { id: 'w2', full_name: 'Сидоров Дмитрий Иванович', specialty: 'Электрик', phone: '+7 (900) 222-33-44', is_active: true },
  { id: 'w3', full_name: 'Кузнецова Анна Олеговна', specialty: 'Клининг', phone: '+7 (900) 333-44-55', is_active: true },
  { id: 'w4', full_name: 'Смирнов Игорь Петрович', specialty: 'Техник ворот', phone: '+7 (900) 444-55-66', is_active: true },
  { id: 'w5', full_name: 'Волков Максим Андреевич', specialty: 'Универсал', phone: '+7 (900) 555-66-77', is_active: true },
];

export const initialRequests = [
  {
    id: 'req1', premises_id: 'p2', title: 'Протечка трубы (рядом диваны!)', description: 'В углу у ворот образовалась лужа, капает с потолка. Под угрозой диваны арендатора. Нужен срочный ремонт.', urgency: 'Аварийная', repair_cost: null, status: 'В работе', created_at: '2026-03-10T08:30:00', created_by_name: 'Иванов Иван', photo_url: 'placeholder',
    category: 'Ремонт и инженерия', worker_id: 'w1', result_photo_url: null, worker_comment: null, quality_rating: null,
  },
  {
    id: 'req2', premises_id: 'p4', title: 'Не работает освещение', description: 'Перегорели лампы в секции Б. Просьба заменить.', urgency: 'Плановая', repair_cost: 5000, status: 'Выполнено', created_at: '2026-03-05T10:00:00', created_by_name: 'Смирнов Алексей', photo_url: null,
    category: 'Ремонт и инженерия', worker_id: 'w2', result_photo_url: 'placeholder', worker_comment: 'Заменены лампы', quality_rating: 5,
  },
  {
    id: 'req3', premises_id: 'p3', title: 'Стучит вентиляция', description: 'Громкий металлический стук при работе вытяжки.', urgency: 'Срочная', repair_cost: null, status: 'В работе', created_at: '2026-03-09T14:15:00', created_by_name: 'Иванов Иван', photo_url: null,
    category: 'Ремонт и инженерия', worker_id: null, result_photo_url: null, worker_comment: null, quality_rating: null,
  },
  {
    id: 'req4', premises_id: 'p3', title: 'Устранение протечки в корпусе Б', description: 'Заварили трубу, протечка устранена.', urgency: 'Аварийная', repair_cost: 12000, status: 'На проверке', created_at: '2026-03-11T10:00:00', created_by_name: 'Иванов Иван', photo_url: 'placeholder',
    category: 'Ремонт и инженерия', worker_id: 'w1', result_photo_url: 'placeholder', worker_comment: 'Заменил участок трубы, проверил давление.', quality_rating: null,
  },
  {
    id: 'req5', premises_id: 'p7', title: 'Расчистка снега у ворот', description: 'Занесло подъездную площадку.', urgency: 'Срочная', repair_cost: null, status: 'В работе', created_at: '2026-03-12T09:00:00', created_by_name: 'Сидоров Олег', photo_url: null,
    category: 'Территория и снег', worker_id: 'w5', result_photo_url: null, worker_comment: null, quality_rating: null,
  }
];