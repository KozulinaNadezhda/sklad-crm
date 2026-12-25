import { useMemo, useState } from 'react';
import { Phone, Mail, MapPin, User, ShieldAlert, History, Edit2, Check, X, KeyRound } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatMoney, formatDate } from '../../utils/format';
import { COUNTERPARTY_STATUS } from '../../utils/constants';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Input from '../ui/Input';

const STATUS_VARIANTS = {
  [COUNTERPARTY_STATUS.TRUSTED]: 'success',
  [COUNTERPARTY_STATUS.DELAYED]: 'warning',
  [COUNTERPARTY_STATUS.BLACKLIST]: 'danger',
};

const CONTRACT_STATUS_LABELS = {
  draft: 'Черновик',
  signing_scheduled: 'Назначена встреча',
  active: 'Действует',
  terminated: 'Расторгнут',
};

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

function ResetTenantPasswordModal({ isOpen, onClose, tenantId, tenantName }) {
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
      await resetUserPassword({ tenant_id: tenantId, new_password: newPass.trim() });
      toast.success(`Пароль для арендатора «${tenantName}» успешно обновлен`);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Ошибка сброса пароля');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Сброс пароля арендатора" size="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-500">
          Установите новый временный пароль для доступа компании <strong>«{tenantName}»</strong> в личный кабинет:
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

export default function CounterpartyModal({ isOpen, onClose, tenant }) {
  const { tenants, contracts, premises, updateTenant, updateTenantStatus } = useAppContext();
  const toast = useToast();
  const [isUpdating, setIsUpdating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isResetPassOpen, setIsResetPassOpen] = useState(false);
  const [editData, setEditData] = useState({
    contact_name: '',
    phone: '',
    email: '',
    legal_address: '',
  });

  const currentTenant = useMemo(() => {
    if (!tenant) return null;
    return tenants.find((t) => String(t.id) === String(tenant.id)) || tenant;
  }, [tenants, tenant]);

  const rentalHistory = useMemo(() => {
    if (!currentTenant) return [];

    const history = [];
    const seenPremises = new Set();
    const tenantContracts = currentTenant.contracts || contracts.filter((c) => String(c.tenant_id) === String(currentTenant.id));

    tenantContracts.forEach((c) => {
      const p = c.premises || premises.find((pr) => String(pr.id) === String(c.premises_id));
      if (p) {
        history.push({
          id: c.id,
          premisesName: `${p.number} (${p.building})`,
          dateFrom: c.date_from,
          dateTo: c.date_to,
          rate: c.rate_rub_month,
          status: c.status,
        });
        seenPremises.add(String(p.id));
      }
    });

    (currentTenant.rental_history || []).forEach((h) => {
      if (!seenPremises.has(String(h.premises_id))) {
        const p = premises.find((pr) => String(pr.id) === String(h.premises_id));
        if (p) {
          history.push({
            id: `hist-${h.premises_id}-${h.date_from}`,
            premisesName: `${p.number} (${p.building})`,
            dateFrom: h.date_from,
            dateTo: h.date_to,
            rate: null,
            status: 'terminated',
          });
        }
      }
    });

    return history.sort((a, b) => new Date(b.dateFrom) - new Date(a.dateFrom));
  }, [currentTenant, contracts, premises]);

  if (!currentTenant) return null;

  const handleClose = () => {
    setIsEditing(false);
    onClose();
  };

  const handleStartEdit = () => {
    setEditData({
      contact_name: currentTenant.contact_name || '',
      phone: currentTenant.phone || '',
      email: currentTenant.email || '',
      legal_address: currentTenant.legal_address || '',
    });
    setIsEditing(true);
  };

  const handleSaveContacts = async (e) => {
    e.preventDefault();
    const phoneDigits = editData.phone.replace(/\D/g, '');
    if (phoneDigits.length !== 11) {
      toast.error('Введите корректный номер телефона из 11 цифр');
      return;
    }
    if (!editData.contact_name.trim() || !editData.email.trim()) {
      toast.error('Заполните контактное лицо и Email');
      return;
    }

    setIsUpdating(true);
    try {
      await updateTenant(currentTenant.id, {
        contact_name: editData.contact_name.trim(),
        phone: editData.phone.trim(),
        email: editData.email.trim(),
        legal_address: editData.legal_address.trim(),
      });
      setIsEditing(false);
      toast.success('Контакты контрагента обновлены');
    } catch {
      // Ошибка обрабатывается в контексте
    } finally {
      setIsUpdating(false);
    }
  };

  const handleStatusChange = async (e) => {
    setIsUpdating(true);
    try {
      await updateTenantStatus(currentTenant.id, e.target.value);
      toast.success('Статус надежности обновлен');
    } catch {
      // Ошибка обработана в контексте
    } finally {
      setIsUpdating(false);
    }
  };

  const activeContracts = rentalHistory.filter((h) => h.status === 'active');
  const totalMonthlyVolume = activeContracts.reduce((sum, c) => sum + Number(c.rate || 0), 0);

  return (
    <>
      <Modal isOpen={isOpen} onClose={handleClose} title="Карточка контрагента" size="lg">
        <div className="space-y-6">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-bold text-slate-900 leading-tight">{currentTenant.name}</h3>
                <Badge variant="neutral">{currentTenant.type}</Badge>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant={STATUS_VARIANTS[currentTenant.reliability_status] || 'neutral'} className="w-fit">
                  {currentTenant.reliability_status}
                </Badge>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    title="Редактировать контакты"
                    className="p-1.5 text-slate-500 hover:text-indigo-600 bg-white border border-slate-200 rounded-lg transition"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsResetPassOpen(true)}
                  title="Сбросить пароль для арендатора"
                  className="p-1.5 text-slate-500 hover:text-indigo-600 bg-white border border-slate-200 rounded-lg transition"
                >
                  <KeyRound className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-500 mb-4">
              ИНН: {currentTenant.inn || '—'} {currentTenant.kpp ? `· КПП: ${currentTenant.kpp}` : ''}
            </p>

            {!isEditing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2 text-slate-600 min-w-0">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{currentTenant.contact_name || '—'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600 min-w-0">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{currentTenant.phone || '—'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600 min-w-0">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="break-all">{currentTenant.email || '—'}</span>
                </div>
                <div className="flex items-start gap-2 text-slate-600 min-w-0">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span className="break-words">{currentTenant.legal_address || '—'}</span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveContacts} className="space-y-3 pt-2 border-t border-slate-200 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Контактное лицо *"
                    value={editData.contact_name}
                    onChange={(e) => setEditData({ ...editData, contact_name: e.target.value })}
                    required
                  />
                  <Input
                    label="Телефон (11 цифр) *"
                    type="tel"
                    value={editData.phone}
                    onChange={(e) => setEditData({ ...editData, phone: formatPhoneMask(e.target.value) })}
                    placeholder="+7 (999) 000-00-00"
                    required
                  />
                  <Input
                    label="Email *"
                    type="email"
                    value={editData.email}
                    onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                    required
                  />
                  <Input
                    label="Юридический адрес"
                    value={editData.legal_address}
                    onChange={(e) => setEditData({ ...editData, legal_address: e.target.value })}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-soft">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Сумма активных договоров</p>
              <p className="text-xl font-bold text-slate-900">{formatMoney(totalMonthlyVolume)} <span className="text-sm font-normal text-slate-500">/ мес</span></p>
              <p className="text-xs text-slate-500 mt-1">{activeContracts.length} активных договора</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-soft">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Текущий долг</p>
              <p className={`text-xl font-bold ${currentTenant.debt_amount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                {formatMoney(currentTenant.debt_amount)}
              </p>
              <p className="text-xs text-slate-500 mt-1">{currentTenant.debt_amount > 0 ? 'Требуется взыскание' : 'Задолженности нет'}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-soft flex flex-col justify-center">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                <ShieldAlert className="w-4 h-4" /> Надежность
              </label>
              <select
                value={currentTenant.reliability_status}
                onChange={handleStatusChange}
                disabled={isUpdating}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition cursor-pointer disabled:opacity-50"
              >
                {Object.values(COUNTERPARTY_STATUS).map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-500" /> История и текущие аренды
            </h4>

            {rentalHistory.length > 0 ? (
              <>
                <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">Помещение</th>
                        <th className="px-4 py-2.5">Период</th>
                        <th className="px-4 py-2.5">Ставка</th>
                        <th className="px-4 py-2.5">Статус</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rentalHistory.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2.5 font-medium text-slate-900">{item.premisesName}</td>
                          <td className="px-4 py-2.5 text-slate-600 text-xs">
                            {formatDate(item.dateFrom)} — {item.dateTo ? formatDate(item.dateTo) : 'наст. время'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{item.rate ? formatMoney(item.rate) : '—'}</td>
                          <td className="px-4 py-2.5">
                            <Badge variant={
                              item.status === 'active' ? 'success' :
                              item.status === 'signing_scheduled' ? 'info' :
                              item.status === 'terminated' ? 'danger' : 'neutral'
                            }>
                              {CONTRACT_STATUS_LABELS[item.status] || item.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden flex flex-col gap-2">
                  {rentalHistory.map((item, idx) => (
                    <div key={idx} className="bg-white border border-slate-200 p-3 rounded-lg flex flex-col gap-2 text-sm shadow-sm">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-semibold text-slate-900">{item.premisesName}</span>
                        <Badge variant={
                          item.status === 'active' ? 'success' :
                          item.status === 'signing_scheduled' ? 'info' :
                          item.status === 'terminated' ? 'danger' : 'neutral'
                        } className="text-[10px] shrink-0">
                          {CONTRACT_STATUS_LABELS[item.status] || item.status}
                        </Badge>
                      </div>
                      <div className="flex flex-col text-slate-600 text-xs gap-1">
                        <span>{formatDate(item.dateFrom)} — {item.dateTo ? formatDate(item.dateTo) : 'наст. время'}</span>
                        {item.rate && <span>Ставка: {formatMoney(item.rate)} / мес</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500 italic bg-slate-50 p-4 rounded-lg text-center border border-slate-200">
                У этого контрагента пока нет истории аренды.
              </p>
            )}
          </div>
        </div>
      </Modal>

      <ResetTenantPasswordModal
        isOpen={isResetPassOpen}
        onClose={() => setIsResetPassOpen(false)}
        tenantId={currentTenant.id}
        tenantName={currentTenant.name}
      />
    </>
  );
}