import { useState, useMemo, useEffect } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { URGENCY, URGENCY_LABELS, REQUEST_CATEGORIES } from '../../utils/constants';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import Button from '../ui/Button';

export default function CreateRequestModal({ isOpen, onClose }) {
  const { premises, createRequest, workers } = useAppContext();
  const { user } = useAuth();
  const toast = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [complex, setComplex] = useState('');
  
  const [formData, setFormData] = useState({
    premises_id: '',
    category: REQUEST_CATEGORIES[0],
    worker_id: '',
    title: '',
    description: '',
    urgency: URGENCY.EMERGENCY,
    photo_file: null,
  });

  const availableComplexes = useMemo(() => [...new Set(premises.map(p => p.complex).filter(Boolean))], [premises]);

  useEffect(() => {
    if (isOpen && availableComplexes.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setComplex(availableComplexes[0]);
    }
  }, [isOpen, availableComplexes]);

  const availablePremises = premises.filter(p => p.complex === complex);
  const activeWorkers = workers.filter(w => w.is_active !== false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    setFormData({ ...formData, photo_file: e.target.files[0] || null });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.premises_id) {
      toast.error('Выберите помещение');
      return;
    }

    setIsSubmitting(true);
    try {
      await createRequest({
        ...formData,
        premises_id: Number(formData.premises_id),
        worker_id: formData.worker_id ? Number(formData.worker_id) : null,
        status: formData.worker_id ? 'В работе' : 'Новая',
        created_by_name: user?.name || 'Управляющий',
        photo_url: formData.photo_file, // Передаем File объект
      });

      toast.success('Заявка успешно создана');
      onClose();
      
      setFormData({
        premises_id: '', category: REQUEST_CATEGORIES[0], worker_id: '', 
        title: '', description: '', urgency: URGENCY.EMERGENCY, photo_file: null
      });
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Создание новой заявки" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Комплекс"
            value={complex}
            onChange={(e) => {
              setComplex(e.target.value);
              setFormData({ ...formData, premises_id: '' });
            }}
            options={availableComplexes.map(c => ({ value: c, label: c }))}
          />
          <Select
            label="Помещение / Бокс"
            name="premises_id"
            value={formData.premises_id}
            onChange={handleChange}
            placeholder="Выберите бокс..."
            required
            options={availablePremises.map(p => ({ value: p.id, label: `${p.number} (${p.building})` }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Категория услуги"
            name="category"
            value={formData.category}
            onChange={handleChange}
            options={REQUEST_CATEGORIES.map(c => ({ value: c, label: c }))}
          />
          <Select
            label="Уровень срочности"
            name="urgency"
            value={formData.urgency}
            onChange={handleChange}
            options={Object.values(URGENCY).map(u => ({ value: u, label: URGENCY_LABELS[u] }))}
          />
        </div>

        <Select
          label="Назначить исполнителя (опционально)"
          name="worker_id"
          value={formData.worker_id}
          onChange={handleChange}
          options={[
            { value: '', label: '— Не назначен (создать как «Новая») —' },
            ...activeWorkers.map(w => ({ value: w.id, label: `${w.full_name} (${w.specialty})` }))
          ]}
        />

        <Input 
          label="Краткая тема неисправности" 
          name="title" 
          value={formData.title} 
          onChange={handleChange} 
          placeholder="Например: Протечка трубы" 
          required 
        />

        <Textarea 
          label="Подробное описание" 
          name="description" 
          value={formData.description} 
          onChange={handleChange} 
          placeholder="Опишите проблему, укажите ориентиры..." 
          required 
        />

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Фото поломки (опционально)</label>
          <input 
            type="file" 
            accept="image/*"
            onChange={handleFileChange}
            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition"
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-6">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>Отмена</Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>Создать заявку</Button>
        </div>
      </form>
    </Modal>
  );
}