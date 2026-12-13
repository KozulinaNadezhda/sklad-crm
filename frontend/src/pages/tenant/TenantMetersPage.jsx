import { useState, useMemo, useRef } from 'react';
import { Zap, Droplet, Flame, Upload, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatNumber, formatDate } from '../../utils/format';
import { METER_TYPE, METER_TYPE_UNIT, READING_STATUS } from '../../utils/constants';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import EmptyState from '../../components/ui/EmptyState';

const ALLOWED_IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMG_EXT = /\.(jpe?g|png|webp)$/i;

const METER_ICONS = {
  [METER_TYPE.ELECTRICITY]: <Zap className="w-5 h-5 text-amber-500" />,
  [METER_TYPE.WATER]: <Droplet className="w-5 h-5 text-blue-500" />,
  [METER_TYPE.HEATING]: <Flame className="w-5 h-5 text-orange-500" />,
};

function MeterCard({ meter, lastReading, lastAcceptedValue, onSubmit }) {
  const [currentValue, setCurrentValue] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef(null);
  const toast = useToast();

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMG_TYPES.includes(file.type) && !ALLOWED_IMG_EXT.test(file.name)) {
      toast.error('Допустимы только изображения формата JPG, PNG или WEBP');
      e.target.value = '';
      setPhotoFile(null);
      return;
    }
    setPhotoFile(file);
  };

  const handleSubmit = async () => {
    if (!currentValue || Number(currentValue) <= 0) {
      toast.error('Введите корректное текущее показание');
      return;
    }
    if (!photoFile) {
      toast.error('Прикрепите фото счётчика (это обязательное поле)');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        meter_id: meter.id,
        date: new Date().toISOString().split('T')[0],
        current_value: Number(currentValue),
        photo_url: photoFile,
      });

      setCurrentValue('');
      setPhotoFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success('Показания успешно отправлены управляющему');
    } catch (error) {
      toast.error(error?.message || 'Не удалось отправить показания');
    } finally {
      setIsSubmitting(false);
    }
  };

  const unit = METER_TYPE_UNIT[meter.type] || '';
  const isPending = lastReading?.status === READING_STATUS.PENDING;
  const isRejected = lastReading?.status === READING_STATUS.REJECTED;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-soft flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-50 rounded-lg shrink-0">
            {METER_ICONS[meter.type]}
          </div>
          <div>
            <h4 className="font-semibold text-slate-900">{meter.type}</h4>
            <p className="text-xs text-slate-500 font-mono">Зав. № {meter.serial_number}</p>
          </div>
        </div>

        {lastReading && (
          <div className="flex flex-col items-end gap-1 shrink-0">
            <Badge variant={
              lastReading.status === READING_STATUS.ACCEPTED ? 'success' :
              lastReading.status === READING_STATUS.REJECTED ? 'danger' : 'info'
            }>
              {lastReading.status}
            </Badge>
            <span className="text-[10px] text-slate-400">{formatDate(lastReading.date)}</span>
          </div>
        )}
      </div>

      {/* Состояние "На проверке" */}
      {isPending && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex flex-col items-center justify-center text-center gap-1">
          <Clock className="w-5 h-5 text-blue-500 mb-1" />
          <p className="text-sm font-semibold text-blue-900">
            Передано на проверку: {formatNumber(lastReading.current_value)} {unit}
          </p>
          <p className="text-xs text-blue-700">Показания находятся на рассмотрении диспетчера</p>
        </div>
      )}

      {/* Состояние "Отклонено" */}
      {isRejected && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
          <div className="flex items-start gap-2 text-red-800 mb-1">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="font-semibold">Показание отклонено (было введено: {formatNumber(lastReading.current_value)})</p>
          </div>
          <p className="text-red-700 text-xs pl-6">Причина: {lastReading.rejection_reason}</p>
        </div>
      )}

      {/* Поле ввода (показываем, если не на проверке) */}
      {!isPending && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end bg-slate-50 p-4 rounded-lg">
            <div>
              <span className="block text-xs text-slate-500 mb-1">Предыдущее</span>
              <div className="font-medium text-slate-700 bg-white border border-slate-200 rounded px-3 py-1.5 text-sm">
                {formatNumber(lastAcceptedValue)} <span className="text-xs text-slate-400">{unit}</span>
              </div>
            </div>
            <div>
              <Input
                label="Текущее *"
                type="number"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                placeholder="Введите значение"
                className="bg-white"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <label className="w-full sm:flex-1 cursor-pointer">
              <div className={`flex items-center justify-center gap-2 border-2 border-dashed rounded-lg p-2.5 text-sm transition-colors
                ${photoFile ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-300 hover:bg-slate-50 text-slate-500'}`}>
                {photoFile ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Upload className="w-4 h-4 shrink-0" />}
                <span className="truncate">{photoFile ? photoFile.name : 'Прикрепить фото *'}</span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>

            <Button
              variant="primary"
              onClick={handleSubmit}
              disabled={isSubmitting}
              isLoading={isSubmitting}
              className="w-full sm:w-auto"
            >
              {isRejected ? 'Отправить исправленное' : 'Отправить'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export default function TenantMetersPage() {
  const { user } = useAuth();
  const { contracts, premises, meters, readings, addReading } = useAppContext();

  const myPremisesIds = useMemo(() => {
    if (!user?.tenant_id) return [];
    return contracts
      .filter((c) => String(c.tenant_id) === String(user.tenant_id) && c.status === 'active')
      .map((c) => c.premises_id);
  }, [contracts, user]);

  const groupedMeters = useMemo(() => {
    return myPremisesIds.map((pId) => {
      const premisesData = premises.find((p) => String(p.id) === String(pId));
      const premisesMeters = meters.filter((m) => String(m.premises_id) === String(pId));

      return {
        premises: premisesData,
        meters: premisesMeters.map((meter) => {
          const meterReadings = readings
            .filter((r) => String(r.meter_id) === String(meter.id))
            .sort((a, b) => new Date(b.date) - new Date(a.date));

          const lastReading = meterReadings[0];
          const lastAccepted = meterReadings.find((r) => r.status === READING_STATUS.ACCEPTED);
          const lastAcceptedValue = lastAccepted ? lastAccepted.current_value : 0;

          return { meter, lastReading, lastAcceptedValue };
        }),
      };
    }).filter((group) => group.premises && group.meters.length > 0);
  }, [myPremisesIds, premises, meters, readings]);

  const handleSubmitReading = async (data) => {
    await addReading(data);
  };

  const getPremiseName = (premise) => {
    if (!premise || !premise.number) return 'Бокс';
    const num = String(premise.number);
    return num.toLowerCase().includes('бокс') ? num : `Бокс ${num}`;
  };

  return (
    <div className="animate-fade-in pb-10 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Передача показаний счётчиков</h1>
        <p className="text-sm text-slate-500 mt-1">Введите текущие значения приборов учета и обязательно прикрепите фото</p>
      </div>

      {groupedMeters.length > 0 ? (
        <div className="space-y-8">
          {groupedMeters.map((group, idx) => (
            <div key={idx}>
              <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <span className="w-2 h-6 bg-indigo-500 rounded-sm" />
                {getPremiseName(group.premises)} · {group.premises.building}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.meters.map(({ meter, lastReading, lastAcceptedValue }) => (
                  <MeterCard
                    key={meter.id}
                    meter={meter}
                    lastReading={lastReading}
                    lastAcceptedValue={lastAcceptedValue}
                    onSubmit={handleSubmitReading}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Нет привязанных счетчиков"
          description="Счетчики появятся здесь, как только управляющий привяжет их к вашему помещению."
          icon={<Clock className="w-6 h-6" />}
        />
      )}
    </div>
  );
}