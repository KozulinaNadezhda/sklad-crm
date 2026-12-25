import { useMemo, useState } from 'react';
import { Star, CheckCircle2, Clock, Edit2, Check, X, KeyRound } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/format';
import { REQUEST_STATUS, WORKER_SPECIALTIES } from '../../utils/constants';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';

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

function ResetWorkerPasswordModal({ isOpen, onClose, workerId, workerName }) {
  const { resetUserPassword } = useAppContext();
  const toast = useToast();
  const [newPass, setNewPass] = useState('123456');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPass.length < 6) {
      toast.error('Пароль должен содержать минимум 6 символов');
      return;
    }
    setIsSubmitting(true);
    try {
      await resetUserPassword({ worker_id: workerId, new_password: newPass.trim() });
      toast.success(`Пароль для мастера «${workerName}» успешно обновлен`);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Ошибка сброса пароля');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Сброс пароля сотрудника" size="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-500">
          Установите новый пароль для входа сотрудника <strong>«{workerName}»</strong>:
        </p>
        <Input
          label="Новый пароль *"
          type="text"
          value={newPass}
          onChange={(e) => setNewPass(e.target.value)}
          required
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>Отмена</Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>Установить пароль</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function WorkerModal({ isOpen, onClose, worker }) {
  const { workers, requests, premises, getWorkerStats, updateWorker } = useAppContext();
  const toast = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isResetPassOpen, setIsResetPassOpen] = useState(false);
  const [editData, setEditData] = useState({
    full_name: '',
    specialty: WORKER_SPECIALTIES[0],
    phone: '',
  });

  const currentWorker = useMemo(() => {
    if (!worker) return null;
    return workers.find((w) => String(w.id) === String(worker.id)) || worker;
  }, [workers, worker]);

  const workerRequests = useMemo(() => {
    if (!currentWorker) return [];
    return requests
      .filter((r) => String(r.worker_id) === String(currentWorker.id))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [requests, currentWorker]);

  if (!currentWorker) return null;

  const stats = getWorkerStats(currentWorker.id);

  const handleClose = () => {
    setIsEditing(false);
    onClose();
  };

  const handleStartEdit = () => {
    setEditData({
      full_name: currentWorker.full_name || '',
      specialty: currentWorker.specialty || WORKER_SPECIALTIES[0],
      phone: currentWorker.phone || '',
    });
    setIsEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editData.full_name.trim()) {
      toast.error('Укажите ФИО сотрудника');
      return;
    }
    const phoneDigits = editData.phone.replace(/\D/g, '');
    if (phoneDigits.length !== 11) {
      toast.error('Введите корректный номер телефона из 11 цифр');
      return;
    }

    setIsUpdating(true);
    try {
      await updateWorker(currentWorker.id, {
        full_name: editData.full_name.trim(),
        specialty: editData.specialty,
        phone: editData.phone.trim(),
      });
      setIsEditing(false);
      toast.success('Данные сотрудника обновлены');
    } catch {
      // Ошибка обрабатывается в контексте
    } finally {
      setIsUpdating(false);
    }
  };

  const formatPremiseTitle = (p) => {
    if (!p?.number) return '—';
    return String(p.number).toLowerCase().includes('бокс') ? p.number : `Бокс ${p.number}`;
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleClose} title="Карточка сотрудника" size="lg">
        <div className="space-y-6">
          <div className="bg-slate-50 p-4 sm:p-5 rounded-xl border border-slate-200">
            {!isEditing ? (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900">{currentWorker.full_name}</h2>
                    <button
                      type="button"
                      onClick={handleStartEdit}
                      title="Редактировать данные сотрудника"
                      className="p-1.5 text-slate-500 hover:text-indigo-600 bg-white border border-slate-200 rounded-lg transition"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsResetPassOpen(true)}
                      title="Сбросить пароль сотрудника"
                      className="p-1.5 text-slate-500 hover:text-indigo-600 bg-white border border-slate-200 rounded-lg transition"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5">
                    <Badge variant="primary">{currentWorker.specialty}</Badge>
                    <span className="text-sm text-slate-500">{currentWorker.phone || 'Телефон не указан'}</span>
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="flex items-center sm:justify-end gap-1 text-2xl font-bold text-amber-500">
                    <Star className="w-6 h-6 fill-amber-500" />
                    {stats.avgRating > 0 ? stats.avgRating.toFixed(1) : '—'}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Средняя оценка</p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-3 animate-fade-in">
                <Input
                  label="ФИО сотрудника *"
                  value={editData.full_name}
                  onChange={(e) => setEditData({ ...editData, full_name: e.target.value })}
                  required
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Специализация *"
                    value={editData.specialty}
                    onChange={(e) => setEditData({ ...editData, specialty: e.target.value })}
                    options={WORKER_SPECIALTIES.map((s) => ({ value: s, label: s }))}
                  />
                  <Input
                    label="Телефон (11 цифр) *"
                    type="tel"
                    value={editData.phone}
                    onChange={(e) => setEditData({ ...editData, phone: formatPhoneMask(e.target.value) })}
                    placeholder="+7 (999) 000-00-00"
                    required
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="ghost" size="sm" icon={<X className="w-4 h-4" />} onClick={() => setIsEditing(false)} disabled={isUpdating}>
                    Отмена
                  </Button>
                  <Button type="submit" variant="primary" size="sm" icon={<Check className="w-4 h-4" />} isLoading={isUpdating}>
                    Сохранить
                  </Button>
                </div>
              </form>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="bg-white border border-slate-200 p-3 sm:p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 shadow-soft">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-600 shrink-0">
                <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold text-slate-900">{stats.inProgress}</p>
                <p className="text-xs text-slate-500">Сейчас в работе</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 p-3 sm:p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 shadow-soft">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold text-slate-900">{stats.completed}</p>
                <p className="text-xs text-slate-500">Выполнено всего</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">История заявок</h3>

            {workerRequests.length > 0 ? (
              <>
                <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden max-h-[300px] overflow-y-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5 bg-slate-50">Заявка</th>
                        <th className="px-4 py-2.5 bg-slate-50">Помещение</th>
                        <th className="px-4 py-2.5 bg-slate-50">Дата</th>
                        <th className="px-4 py-2.5 bg-slate-50">Статус</th>
                        <th className="px-4 py-2.5 bg-slate-50 text-center">Оценка</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {workerRequests.map((req) => {
                        const p = premises.find((pr) => String(pr.id) === String(req.premises_id));
                        return (
                          <tr key={req.id} className="hover:bg-slate-50/50">
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-900 truncate max-w-[150px]" title={req.title}>{req.title}</p>
                              <p className="text-xs text-slate-500">{req.category}</p>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{formatPremiseTitle(p)}</td>
                            <td className="px-4 py-3 text-xs text-slate-500">{formatDate(req.created_at)}</td>
                            <td className="px-4 py-3">
                              <Badge variant={req.status === REQUEST_STATUS.COMPLETED ? 'success' : 'warning'}>
                                {req.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-center">
                              {req.quality_rating ? (
                                <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                                  <Star className="w-3.5 h-3.5 fill-amber-500" /> {req.quality_rating}
                                </span>
                              ) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {workerRequests.map((req) => {
                    const p = premises.find((pr) => String(pr.id) === String(req.premises_id));
                    return (
                      <div key={req.id} className="bg-white border border-slate-200 p-3 rounded-lg flex flex-col gap-2 text-sm shadow-sm">
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-semibold text-slate-900 leading-tight break-words">{req.title}</span>
                          <Badge variant={req.status === REQUEST_STATUS.COMPLETED ? 'success' : 'warning'} className="text-[10px] shrink-0">
                            {req.status}
                          </Badge>
                        </div>
                        <div className="text-xs text-slate-500 flex justify-between">
                          <span>{formatPremiseTitle(p)}</span>
                          <span>{formatDate(req.created_at)}</span>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-100 pt-2 mt-1">
                          <span className="text-xs text-slate-500">{req.category}</span>
                          {req.quality_rating ? (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-500 text-sm">
                              <Star className="w-3.5 h-3.5 fill-amber-500" /> {req.quality_rating}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500 italic p-4 bg-slate-50 rounded-lg text-center border border-slate-200">
                Сотрудник пока не выполнял заявок
              </p>
            )}
          </div>
        </div>
      </Modal>

      <ResetWorkerPasswordModal
        isOpen={isResetPassOpen}
        onClose={() => setIsResetPassOpen(false)}
        workerId={currentWorker.id}
        workerName={currentWorker.full_name}
      />
    </>
  );
}