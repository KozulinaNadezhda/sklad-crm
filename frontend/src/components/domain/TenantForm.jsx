import { useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';

function formatPhoneMask(rawValue) {
  let digits = rawValue.replace(/\D/g, '');
  if (!digits) return '';
  if (digits[0] === '8' || digits[0] === '7') {
    digits = '7' + digits.slice(1);
  } else {
    digits = '7' + digits;
  }
  digits = digits.slice(0, 11);

  let formatted = '+7';
  if (digits.length > 1) formatted += ' (' + digits.slice(1, 4);
  if (digits.length >= 4) formatted += ')';
  if (digits.length > 4) formatted += ' ' + digits.slice(4, 7);
  if (digits.length > 7) formatted += '-' + digits.slice(7, 9);
  if (digits.length > 9) formatted += '-' + digits.slice(9, 11);
  return formatted;
}

const NAME_PLACEHOLDERS = {
  'ООО': '«Ромашка»',
  'АО': '«Вектор»',
  'ИП': 'Иванов Иван Иванович',
};

export default function TenantForm({ isOpen, onClose, onTenantAdded }) {
  const { addTenant } = useAppContext();
  const toast = useToast();

  const [formData, setFormData] = useState({
    type: 'ООО',
    name: '',
    inn: '',
    kpp: '',
    legal_address: '',
    contact_name: '',
    phone: '',
    email: '',
    login: '',
    password: '123456',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'phone') {
      setFormData((prev) => ({ ...prev, phone: formatPhoneMask(value) }));
      return;
    }
    if (name === 'inn') {
      const maxLen = formData.type === 'ИП' ? 12 : 10;
      const onlyDigits = value.replace(/\D/g, '').slice(0, maxLen);
      setFormData((prev) => ({ ...prev, inn: onlyDigits }));
      return;
    }
    if (name === 'kpp') {
      const onlyDigits = value.replace(/\D/g, '').slice(0, 9);
      setFormData((prev) => ({ ...prev, kpp: onlyDigits }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (phoneDigits.length !== 11) {
      toast.error('Введите корректный номер телефона из 11 цифр');
      return;
    }

    const requiredInnLen = formData.type === 'ИП' ? 12 : 10;
    if (formData.inn.length !== requiredInnLen) {
      toast.error(`ИНН для ${formData.type} должен содержать ровно ${requiredInnLen} цифр`);
      return;
    }

    if (!formData.login.trim()) {
      toast.error('Укажите логин для входа арендатора');
      return;
    }
    if (formData.password.length < 6) {
      toast.error('Пароль должен содержать минимум 6 символов');
      return;
    }

    const rawName = formData.name.trim();
    const prefixRegex = /^(ООО|АО|ИП)\s+/i;
    const fullOrgName = prefixRegex.test(rawName) ? rawName : `${formData.type} ${rawName}`;

    setIsSubmitting(true);
    try {
      const newId = await addTenant({
        ...formData,
        name: fullOrgName,
        login: formData.login.trim(),
      });
      toast.success('Арендатор и его аккаунт для входа успешно созданы');

      if (onTenantAdded) {
        onTenantAdded(newId);
      }
      onClose();

      setFormData({
        type: 'ООО', name: '', inn: '', kpp: '', legal_address: '',
        contact_name: '', phone: '', email: '', login: '', password: '123456',
      });
    } catch {
      // Ошибка обрабатывается в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Добавление нового арендатора" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="Тип организации *"
            name="type"
            value={formData.type}
            onChange={handleChange}
            options={[
              { value: 'ООО', label: 'ООО' },
              { value: 'АО', label: 'АО' },
              { value: 'ИП', label: 'ИП' },
            ]}
          />
          <div className="sm:col-span-2">
            <Input
              label="Название (без типа ООО/ИП) *"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder={NAME_PLACEHOLDERS[formData.type] || '«Ромашка»'}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={`ИНН (${formData.type === 'ИП' ? '12 цифр' : '10 цифр'}) *`}
            name="inn"
            value={formData.inn}
            onChange={handleChange}
            placeholder={formData.type === 'ИП' ? '770512345678' : '7701234567'}
            required
          />
          <Input
            label="КПП (если есть)"
            name="kpp"
            value={formData.kpp}
            onChange={handleChange}
            placeholder="770101001"
          />
        </div>

        <Input
          label="Юридический адрес *"
          name="legal_address"
          value={formData.legal_address}
          onChange={handleChange}
          placeholder="г. Москва, ул. Складская, д. 1"
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="ФИО контактного лица *"
            name="contact_name"
            value={formData.contact_name}
            onChange={handleChange}
            placeholder="Иванов Иван Иванович"
            required
          />
          <Input
            label="Телефон — 11 цифр *"
            name="phone"
            type="tel"
            value={formData.phone}
            onChange={handleChange}
            placeholder="+7 (999) 000-00-00"
            required
          />
        </div>

        <Input
          label="Email *"
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="mail@company.ru"
          required
        />

        <div className="pt-3 border-t border-slate-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Логин для входа *"
              name="login"
              value={formData.login}
              onChange={handleChange}
              placeholder="Например: romashka"
              required
            />
            <Input
              label="Временный пароль *"
              name="password"
              type="text"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </div>
          <div className="bg-blue-50 text-blue-800 p-3 rounded-lg text-xs">
            <p className="font-semibold mb-0.5">Доступ в личный кабинет</p>
            <p>Арендатор сможет войти на сайт по этому логину и паролю и при желании сменить пароль в профиле.</p>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-6">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>Отмена</Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>Сохранить арендатора</Button>
        </div>
      </form>
    </Modal>
  );
}