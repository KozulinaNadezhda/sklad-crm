import { useState } from 'react';
import { CheckCircle2, Wrench, Calendar, User, Phone, Star, Package, RotateCcw, Image as ImageIcon, UserCheck, XCircle } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatMoney, formatDateTime } from '../../utils/format';
import { URGENCY, URGENCY_LABELS, REQUEST_STATUS, SERVICE_PACKAGES } from '../../utils/constants';
import ProtectedImage from '../ui/ProtectedImage';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import Select from '../ui/Select';

const STATUS_VARIANTS = {
  [REQUEST_STATUS.NEW]: 'info',
  [REQUEST_STATUS.IN_PROGRESS]: 'warning',
  [REQUEST_STATUS.CHECKING]: 'primary',
  [REQUEST_STATUS.COMPLETED]: 'success',
  [REQUEST_STATUS.CANCELLED]: 'neutral',
};

export default function RequestModal({ isOpen, onClose, request, premises, tenant }) {
  const {
    updateRequestCost, workers, contracts, tenants,
    assignWorkerToRequest, managerReviewRequest, completeRequest, cancelRequest,
  } = useAppContext();
  const toast = useToast();

  const [cost, setCost] = useState(request?.repair_cost || '');
  const [rating, setRating] = useState(request?.quality_rating || 0);
  const [managerComment, setManagerComment] = useState(request?.manager_comment || '');
  const [selectedWorkerId, setSelectedWorkerId] = useState(request?.worker_id || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !request) return null;

  const activeContract = contracts.find(
    (c) => String(c.premises_id) === String(premises?.id) && ['active', 'signing_scheduled'].includes(c.status)
  );
  const resolvedTenant = tenant || (activeContract ? tenants.find((t) => String(t.id) === String(activeContract.tenant_id)) : null);
  const currentPackage = activeContract ? SERVICE_PACKAGES[activeContract.service_package] : null;
  const activeWorkers = workers.filter((w) => w.is_active !== false);

  const isLocked = request.status === REQUEST_STATUS.COMPLETED || request.status === REQUEST_STATUS.CANCELLED;

  const handleSaveCostAndWorker = async () => {
    setIsSubmitting(true);
    try {
      if (cost !== '' && Number(cost) >= 0) {
        await updateRequestCost(request.id, cost);
      }
      if (selectedWorkerId && String(selectedWorkerId) !== String(request.worker_id || '')) {
        await assignWorkerToRequest(request.id, selectedWorkerId);
      }
      toast.success('Данные заявки сохранены');
      onClose();
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteDirect = async () => {
    if (cost === '' || Number(cost) < 0) {
      toast.error('Укажите итоговую стоимость работ (0 или больше)');
      return;
    }
    setIsSubmitting(true);
    try {
      await completeRequest(request.id, cost);
      toast.success('Заявка закрыта');
      onClose();
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (cost === '' || Number(cost) < 0) {
      toast.error('Укажите итоговую стоимость работ');
      return;
    }
    if (rating === 0) {
      toast.error('Поставьте оценку качества (1-5 звёзд)');
      return;
    }
    setIsSubmitting(true);
    try {
      await managerReviewRequest(request.id, {
        approved: true,
        quality_rating: rating,
        repair_cost: Number(cost),
        manager_comment: managerComment,
      });
      toast.success('Работа принята, заявка закрыта!');
      onClose();
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReturnToWork = async () => {
    setIsSubmitting(true);
    try {
      await managerReviewRequest(request.id, {
        approved: false,
        manager_comment: managerComment,
      });
      toast.success('Заявка возвращена исполнителю на доработку');
      onClose();
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!window.confirm('Вы уверены, что хотите отменить эту заявку?')) return;
    setIsSubmitting(true);
    try {
      await cancelRequest(request.id);
      onClose();
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const premiseDisplay = premises
    ? `${premises.number} (${premises.building})`
    : (request.premises_number || 'Помещение не указано');

  const applicantDisplay = resolvedTenant?.name || request.created_by_name || 'Управляющий';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Заявка ${request.id}`} size="lg">
      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <div>
            <h3 className="text-xl font-bold text-slate-900 leading-tight">{request.title}</h3>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-slate-500">
              <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {formatDateTime(request.created_at)}</span>
              <span className="flex items-center gap-1"><User className="w-4 h-4" /> {request.created_by_name || 'Система'}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-1">
            <Badge variant={STATUS_VARIANTS[request.status] || 'neutral'}>
              {request.status}
            </Badge>
            <Badge variant="neutral">{request.category || 'Без категории'}</Badge>
            <Badge variant={request.urgency === URGENCY.EMERGENCY ? 'danger' : request.urgency === URGENCY.URGENT ? 'warning' : 'neutral'}>
              {URGENCY_LABELS[request.urgency]}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
          <div>
            <p className="text-slate-500 mb-0.5">Объект (Помещение)</p>
            <p className="font-semibold text-slate-900">{premiseDisplay}</p>
            <p className="text-xs text-slate-500">{premises?.complex || '—'}</p>
          </div>
          <div>
            <p className="text-slate-500 mb-0.5">Заявитель (Арендатор / Автор)</p>
            <p className="font-semibold text-slate-900">{applicantDisplay}</p>
            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
              <Phone className="w-3 h-3" /> {resolvedTenant?.phone || '—'}
            </p>
          </div>
        </div>

        {currentPackage && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
            <Package className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-blue-900">Пакет клиента: «{currentPackage.name}»</p>
              <p className="text-xs text-blue-700 mt-0.5">
                {currentPackage.id === 'basic'
                  ? 'Услуга оплачивается арендатором дополнительно. Внесите полную сумму затрат.'
                  : 'Услуги по этой категории включены в ставку (для клиента 0 ₽, вносите только ваши затраты на рабочего для P&L).'}
              </p>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 p-4 rounded-xl">
          <label className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-indigo-500" /> Назначенный исполнитель
          </label>
          <Select
            value={selectedWorkerId}
            onChange={(e) => setSelectedWorkerId(e.target.value)}
            options={[
              { value: '', label: '— Не назначен —' },
              ...activeWorkers.map((w) => ({ value: w.id, label: `${w.full_name} (${w.specialty})` })),
            ]}
            disabled={isLocked || isSubmitting}
          />
        </div>

        <div>
          <h4 className="text-sm font-semibold text-slate-900 mb-2">Описание проблемы</h4>
          <p className="text-sm text-slate-700 bg-white border border-slate-200 p-3 rounded-lg leading-relaxed whitespace-pre-wrap">
            {request.description}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {request.photo_url && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-1"><ImageIcon className="w-4 h-4" /> Фото «До»</h4>
              <ProtectedImage
                src={request.photo_url}
                alt="До"
                className="w-full h-40 object-cover rounded-lg border border-slate-200"
              />
            </div>
          )}
          {(request.result_photo_url || request.worker_comment) && (
            <div>
              <h4 className="text-sm font-semibold text-emerald-600 mb-2 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Отчёт исполнителя</h4>
              <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg space-y-2">
                {request.result_photo_url && (
                  <ProtectedImage
                    src={request.result_photo_url}
                    alt="После"
                    className="w-full h-32 object-cover rounded"
                  />
                )}
                <p className="text-xs text-emerald-800 italic">"{request.worker_comment || 'Комментарий не оставлен'}"</p>
              </div>
            </div>
          )}
        </div>

        {request.status !== REQUEST_STATUS.CANCELLED ? (
          <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-4 sm:p-5">
            <h4 className="text-sm font-semibold text-indigo-900 mb-3 flex items-center gap-2">
              <Wrench className="w-4 h-4" /> Приёмка работ и стоимость
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Input
                  label="Стоимость работ (₽)"
                  type="number"
                  min="0"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  placeholder="Например: 15000"
                  disabled={isLocked || isSubmitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Оценка качества</label>
                <div className="flex gap-1 items-center h-[38px]">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => !isLocked && !isSubmitting && setRating(star)}
                      className={`transition-colors ${isLocked || isSubmitting ? 'cursor-default' : 'cursor-pointer hover:scale-110'}`}
                    >
                      <Star className={`w-7 h-7 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!isLocked && (
              <div className="mt-4">
                <Textarea
                  label="Комментарий к работе (необязательно)"
                  rows={2}
                  value={managerComment}
                  onChange={(e) => setManagerComment(e.target.value)}
                  placeholder="Отзыв о работе исполнителя..."
                  disabled={isSubmitting}
                />
              </div>
            )}

            {request.status === REQUEST_STATUS.COMPLETED && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-emerald-700 bg-emerald-100 p-3 rounded-lg text-sm">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span className="font-semibold">Заявка закрыта.</span>
                <span>Итоговая стоимость: {formatMoney(request.repair_cost)}. Оценка: {request.quality_rating || '—'}/5.</span>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 flex items-center gap-3 text-slate-600 text-sm">
            <XCircle className="w-5 h-5 shrink-0" />
            <span>Эта заявка была отменена до начала выполнения работ.</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-slate-200">
          {request.status === REQUEST_STATUS.CHECKING ? (
            <>
              <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto justify-center" disabled={isSubmitting}>Отмена</Button>
              <Button variant="danger" onClick={handleReturnToWork} icon={<RotateCcw className="w-4 h-4" />} className="w-full sm:w-auto justify-center" isLoading={isSubmitting}>
                Вернуть в работу
              </Button>
              <Button variant="success" onClick={handleApprove} icon={<CheckCircle2 className="w-4 h-4" />} className="w-full sm:w-auto justify-center" isLoading={isSubmitting}>
                Принять и оценить
              </Button>
            </>
          ) : isLocked ? (
            <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto justify-center">Закрыть окно</Button>
          ) : (
            <>
              {request.status === REQUEST_STATUS.NEW && (
                <Button variant="danger" onClick={handleCancelRequest} icon={<XCircle className="w-4 h-4" />} className="w-full sm:w-auto justify-center sm:mr-auto" isLoading={isSubmitting}>
                  Отменить заявку
                </Button>
              )}
              <Button variant="ghost" onClick={onClose} className="w-full sm:w-auto justify-center" disabled={isSubmitting}>Закрыть</Button>
              <Button variant="primary" onClick={handleSaveCostAndWorker} className="w-full sm:w-auto justify-center" isLoading={isSubmitting}>
                Сохранить данные
              </Button>
              <Button variant="success" onClick={handleCompleteDirect} className="w-full sm:w-auto justify-center" isLoading={isSubmitting}>
                Завершить заявку
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}