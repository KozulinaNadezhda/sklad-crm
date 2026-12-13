import { useState, useEffect } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { TEMP_MODES } from '../../utils/constants';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';
import { ArrowLeft } from 'lucide-react';

export default function WarehouseForm({ isOpen, onClose }) {
  const { addWarehouse, addMeter, premises } = useAppContext();
  const toast = useToast();

  const [formData, setFormData] = useState({
    complex: '',
    address: '',
    building: '',
    number: '',
    area: '',
    ceiling_height: '',
    gate_height: '',
    floor_load: '',
    temp_mode: TEMP_MODES[0].value,
  });

  const [hasMeter, setHasMeter] = useState(false);
  const [meterData, setMeterData] = useState({ type: 'Электричество', serial_number: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Независимые состояния для переключения между Select и Input
  const [isNewComplex, setIsNewComplex] = useState(false);
  const [isNewBuilding, setIsNewBuilding] = useState(false);

  const existingComplexes = [...new Set(premises.map(w => w.complex).filter(Boolean))];
  const existingBuildings = [...new Set(premises.map(w => w.building).filter(Boolean))];

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        setFormData(prev => ({
          ...prev,
          complex: existingComplexes[0] || '',
          building: existingBuildings[0] || '',
        }));
        setIsNewComplex(existingComplexes.length === 0);
        setIsNewBuilding(existingBuildings.length === 0);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChange = (e) => {
    const { name, value } = e.target;

    // Обработка выбора "+ Новый комплекс"
    if (name === 'complex' && value === '__NEW__') {
      setIsNewComplex(true);
      setFormData(prev => ({ ...prev, complex: '', address: '' }));
      return;
    }

    // Обработка выбора "+ Ввести другой корпус"
    if (name === 'building' && value === '__NEW__') {
      setIsNewBuilding(true);
      setFormData(prev => ({ ...prev, building: '' }));
      return;
    }

    setFormData(prev => {
      const updated = { ...prev, [name]: value };

      // Автозаполнение адреса при выборе существующего комплекса
      if (name === 'complex' && value) {
        const match = premises.find(w => w.complex === value);
        if (match && match.address) updated.address = match.address;
      }

      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.complex.trim() || !formData.building.trim() || !formData.number.trim()) {
      toast.error('Заполните обязательные поля (Комплекс, Корпус, Номер)');
      return;
    }
    if (Number(formData.area) <= 0 || Number(formData.ceiling_height) <= 0 || Number(formData.gate_height) <= 0 || Number(formData.floor_load) <= 0) {
      toast.error('Все числовые характеристики должны быть больше 0');
      return;
    }

    setIsSubmitting(true);
    try {
      // addWarehouse возвращает объект созданного склада { id, number, ... }
      const created = await addWarehouse({
        ...formData,
        complex: formData.complex.trim(),
        building: formData.building.startsWith('Корпус') ? formData.building.trim() : `Корпус ${formData.building.trim()}`,
        area: Number(formData.area),
        ceiling_height: Number(formData.ceiling_height),
        gate_height: Number(formData.gate_height),
        floor_load: Number(formData.floor_load),
      });

      // Привязка счетчика к созданному складу
      if (hasMeter && meterData.serial_number) {
        await addMeter({
          premises_id: created.id,
          type: meterData.type,
          serial_number: meterData.serial_number,
        });
      }

      toast.success('Склад успешно добавлен');
      onClose();

      // Сброс формы
      setFormData({
        complex: existingComplexes[0] || '',
        address: '',
        building: existingBuildings[0] || '',
        number: '',
        area: '',
        ceiling_height: '',
        gate_height: '',
        floor_load: '',
        temp_mode: TEMP_MODES[0].value,
      });
      setHasMeter(false);
      setMeterData({ type: 'Электричество', serial_number: '' });
    } catch {
      // Ошибка обрабатывается в контексте (toast.error уже показан)
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Паспортизация нового склада" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

          {/* КОМПЛЕКС */}
          <div>
            {isNewComplex ? (
              <div className="animate-fade-in">
                <Input
                  label="Новый комплекс *"
                  name="complex"
                  value={formData.complex}
                  onChange={handleChange}
                  placeholder="Введите название"
                  required
                />
                {existingComplexes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsNewComplex(false)}
                    className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 mt-1.5 font-medium"
                  >
                    <ArrowLeft className="w-3 h-3" /> Выбрать из списка
                  </button>
                )}
              </div>
            ) : (
              <Select
                label="Комплекс *"
                name="complex"
                value={formData.complex}
                onChange={handleChange}
                options={[
                  ...existingComplexes.map(c => ({ value: c, label: c })),
                  { value: '__NEW__', label: '+ Новый комплекс' }
                ]}
                required
              />
            )}
          </div>

          {/* КОРПУС */}
          <div>
            {isNewBuilding ? (
              <div className="animate-fade-in">
                <Input
                  label="Новый корпус *"
                  name="building"
                  value={formData.building}
                  onChange={handleChange}
                  placeholder="Например: Корпус 6Е, Ангар 2"
                  required
                />
                {existingBuildings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsNewBuilding(false)}
                    className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 mt-1.5 font-medium"
                  >
                    <ArrowLeft className="w-3 h-3" /> Выбрать из списка
                  </button>
                )}
              </div>
            ) : (
              <Select
                label="Корпус *"
                name="building"
                value={formData.building}
                onChange={handleChange}
                options={[
                  ...existingBuildings.map(b => ({ value: b, label: b })),
                  { value: '__NEW__', label: '+ Ввести другой корпус' }
                ]}
                required
              />
            )}
          </div>
        </div>

        <Input label="Адрес" name="address" value={formData.address} onChange={handleChange} placeholder="г. Москва, ул. ..." />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Номер помещения/бокса *" name="number" value={formData.number} onChange={handleChange} placeholder="А-101" required />
          <Input label="Площадь (м²) *" name="area" type="number" min="0.1" step="0.1" value={formData.area} onChange={handleChange} required />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input label="Высота потолков (м) *" name="ceiling_height" type="number" min="0.1" step="0.1" value={formData.ceiling_height} onChange={handleChange} required />
          <Input label="Высота ворот (м) *" name="gate_height" type="number" min="0.1" step="0.1" value={formData.gate_height} onChange={handleChange} required />
          <Input label="Нагрузка на пол (т/м²) *" name="floor_load" type="number" min="0.1" step="0.1" value={formData.floor_load} onChange={handleChange} required />
        </div>

        <Select
          label="Температурный режим *"
          name="temp_mode"
          value={formData.temp_mode}
          onChange={handleChange}
          options={TEMP_MODES}
          required
        />

        <div className="pt-4 border-t border-slate-200">
          <label className="flex items-center gap-2 cursor-pointer mb-3">
            <input
              type="checkbox"
              checked={hasMeter}
              onChange={(e) => setHasMeter(e.target.checked)}
              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
            />
            <span className="text-sm font-medium text-slate-700">Сразу привязать прибор учета (опционально)</span>
          </label>

          {hasMeter && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg animate-fade-in">
              <Select
                label="Тип прибора"
                value={meterData.type}
                onChange={(e) => setMeterData({ ...meterData, type: e.target.value })}
                options={[
                  { value: 'Электричество', label: 'Электричество' },
                  { value: 'Вода', label: 'Вода' },
                  { value: 'Отопление', label: 'Отопление' },
                ]}
              />
              <Input
                label="Серийный номер"
                value={meterData.serial_number}
                onChange={(e) => setMeterData({ ...meterData, serial_number: e.target.value })}
                placeholder="Э-123456"
                required={hasMeter}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 mt-6">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>Отмена</Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>Сохранить склад</Button>
        </div>
      </form>
    </Modal>
  );
}