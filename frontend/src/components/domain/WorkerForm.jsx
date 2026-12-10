import { useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { WORKER_SPECIALTIES } from '../../utils/constants';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';

export default function WorkerForm({ isOpen, onClose }) {
  const { addWorker } = useAppContext();
  const toast = useToast();

  const [formData, setFormData] = useState({
    full_name: '',
    specialty: WORKER_SPECIALTIES[0],
    phone: '',
    login: '',
    password: '123456', // По умолчанию
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await addWorker(formData);
      toast.success('Сотрудник и его аккаунт успешно созданы');
      onClose();
      
      // Сброс
      setFormData({
        full_name: '',
        specialty: WORKER_SPECIALTIES[0],
        phone: '',
        login: '',
        password: '123456',
      });
    } catch {
      // Ошибка обрабатывается в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Добавление сотрудника" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="ФИО сотрудника"
          name="full_name"
          value={formData.full_name}
          onChange={handleChange}
          placeholder="Иванов Иван Иванович"
          required
        />

        <Select
          label="Специализация"
          name="specialty"
          value={formData.specialty}
          onChange={handleChange}
          options={WORKER_SPECIALTIES.map(s => ({ value: s, label: s }))}
        />

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Телефон"
            name="phone"
            type="tel"
            value={formData.phone}
            onChange={handleChange}
            placeholder="+7 (999) 000-00-00"
            required
          />
          <Input
            label="Логин для входа"
            name="login"
            value={formData.login}
            onChange={handleChange}
            placeholder="Например: petrov"
            required
          />
        </div>

        <Input
          label="Пароль для входа"
          name="password"
          type="text"
          value={formData.password}
          onChange={handleChange}
          required
        />

        <div className="bg-blue-50 text-blue-800 p-3 rounded-lg text-xs mt-2">
          <p className="font-semibold mb-1">Доступ в систему</p>
          <p>Сотрудник сможет войти в личный кабинет по указанному логину и паролю.</p>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-6">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>Отмена</Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>Сохранить</Button>
        </div>
      </form>
    </Modal>
  );
}