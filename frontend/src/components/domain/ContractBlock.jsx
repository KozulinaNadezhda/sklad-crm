import { useState, useMemo, useEffect } from 'react';
import { FileText, Download, AlertTriangle, ShieldCheck, CheckCircle2, XCircle, Clock, Package } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatMoney, formatDate, toInputDate, toInputDateTime } from '../../utils/format';
import { COUNTERPARTY_STATUS, SERVICE_PACKAGES } from '../../utils/constants';
import TenantForm from './TenantForm';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';

const ALLOWED_SCAN_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const ALLOWED_SCAN_EXT = /\.(pdf|jpe?g|png)$/i;

export default function ContractBlock({ premises }) {
  const {
    tenants, contracts, createContract, scheduleMeeting, uploadScan,
    activateContract, terminateContract, updateWarehouse, downloadContractPdf,
  } = useAppContext();
  const toast = useToast();
  const [isTenantModalOpen, setIsTenantModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const existingContractId = typeof premises.contract === 'object' ? premises.contract?.id : premises.contract;

  const existingContract = useMemo(() => {
    return existingContractId ? contracts.find((c) => String(c.id) === String(existingContractId)) : null;
  }, [existingContractId, contracts]);

  const [selectedTenantId, setSelectedTenantId] = useState(existingContract?.tenant_id || '');
  const [dateFrom, setDateFrom] = useState(toInputDate(existingContract?.date_from) || '');
  const [dateTo, setDateTo] = useState(toInputDate(existingContract?.date_to) || '');
  const [rate, setRate] = useState(existingContract?.rate_rub_month || '');
  const [contractStatus, setContractStatus] = useState(existingContract?.status || 'draft');
  const [meetingDate, setMeetingDate] = useState(toInputDateTime(existingContract?.meeting_date) || '');
  const [scanFile, setScanFile] = useState(null);
  const [servicePackage, setServicePackage] = useState(existingContract?.service_package || 'basic');

// Синхронизация полей при смене помещения или обновлении договора
  useEffect(() => {
    const timer = setTimeout(() => {
      setSelectedTenantId(existingContract?.tenant_id || '');
      setDateFrom(toInputDate(existingContract?.date_from) || '');
      setDateTo(toInputDate(existingContract?.date_to) || '');
      setRate(existingContract?.rate_rub_month || '');
      setContractStatus(existingContract?.status || 'draft');
      setMeetingDate(toInputDateTime(existingContract?.meeting_date) || '');
      setServicePackage(existingContract?.service_package || 'basic');
      setScanFile(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [premises.id, existingContract]);

  const nowLocal = useMemo(() => {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
  }, []);

  const selectedTenant = tenants.find((t) => String(t.id) === String(selectedTenantId));
  const currentPackage = SERVICE_PACKAGES[servicePackage] || SERVICE_PACKAGES.basic;

  const handleScanChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setScanFile(null);
      return;
    }
    if (!ALLOWED_SCAN_TYPES.includes(file.type) && !ALLOWED_SCAN_EXT.test(file.name)) {
      toast.error('Допустимы только файлы формата PDF, JPG или PNG');
      e.target.value = '';
      setScanFile(null);
      return;
    }
    setScanFile(file);
  };

  const validateDates = () => {
    if (!selectedTenantId || !dateFrom || !dateTo || !rate) {
      toast.error('Заполните все обязательные поля договора');
      return false;
    }
    if (Number(rate) <= 0) {
      toast.error('Арендная ставка должна быть больше 0');
      return false;
    }
    if (dateTo <= dateFrom) {
      toast.error('Дата окончания договора должна быть позже даты начала');
      return false;
    }
    if (contractStatus === 'signing_scheduled') {
      if (!meetingDate) {
        toast.error('Укажите дату и время очного выезда / подписания');
        return false;
      }
      if (new Date(meetingDate).getTime() < Date.now() - 60000) {
        toast.error('Дата и время выезда не могут быть в прошлом');
        return false;
      }
    }
    return true;
  };

  const handleSaveAndActivate = async () => {
    if (!validateDates()) return;

    setIsSubmitting(true);
    try {
      let contractId = existingContract?.id;

      if (!contractId) {
        contractId = await createContract({
          premises_id: premises.id,
          tenant_id: selectedTenantId,
          date_from: dateFrom,
          date_to: dateTo,
          rate_rub_month: Number(rate),
          status: contractStatus,
          meeting_date: contractStatus === 'signing_scheduled' ? meetingDate : null,
          service_package: servicePackage,
        });
      }

      if (contractStatus === 'signing_scheduled') {
        await scheduleMeeting(contractId, meetingDate);
        toast.success('Встреча для подписания назначена');
        return;
      }

      if (contractStatus === 'active') {
        if (scanFile) {
          await uploadScan(contractId, scanFile);
        }
        await activateContract(contractId, premises.id, selectedTenantId, dateFrom);
        toast.success('Договор активирован, склад заселен!');
        return;
      }

      toast.success('Черновик договора сохранен');
    } catch {
      // Ошибка обрабатывается в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGeneratePdf = async () => {
    if (!existingContract && !validateDates()) return;

    setIsSubmitting(true);
    try {
      let contractId = existingContract?.id;

      if (!contractId) {
        contractId = await createContract({
          premises_id: premises.id,
          tenant_id: selectedTenantId,
          date_from: dateFrom,
          date_to: dateTo,
          rate_rub_month: Number(rate),
          status: 'draft',
          service_package: servicePackage,
        });
      }

      await downloadContractPdf(contractId, `contract-${contractId}.pdf`);
    } catch {
      // Ошибка обрабатывается в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTerminate = async () => {
    if (window.confirm('Вы уверены, что хотите расторгнуть договор и освободить склад?')) {
      setIsSubmitting(true);
      try {
        await terminateContract(existingContract.id, premises.id, existingContract.tenant_id);
        toast.success('Договор расторгнут. Склад свободен.');
      } catch {
        // Ошибка обрабатывается в контексте
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  if (premises.status === 'Ремонт') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-soft flex flex-col items-center justify-center text-center h-full min-h-[400px]">
        <div className="w-16 h-16 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 mb-2">Помещение на ремонте</h3>
        <p className="text-slate-500 mb-6 max-w-sm">Объект временно недоступен для заселения. Завершите работы, чтобы вернуть его в оборот.</p>
        <Button
          variant="primary"
          onClick={async () => {
            setIsSubmitting(true);
            try {
              await updateWarehouse(premises.id, { status: 'Свободен' });
              toast.success('Склад переведен в статус «Свободен»');
            } catch {
              // Ошибка обрабатывается в контексте
            } finally {
              setIsSubmitting(false);
            }
          }}
          isLoading={isSubmitting}
        >
          Вернуть в статус «Свободен»
        </Button>
      </div>
    );
  }

  if (premises.status === 'Занят' && existingContract) {
    const tenant = tenants.find((t) => String(t.id) === String(existingContract.tenant_id));
    const activePackage = SERVICE_PACKAGES[existingContract.service_package || 'basic'];

    return (
      <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden flex flex-col h-full">
        <div className="p-6 border-b border-slate-100 bg-emerald-50/30 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <h3 className="text-lg font-semibold text-slate-900">Договор активен</h3>
            </div>
            <p className="text-sm text-slate-500">№ {existingContract.number}</p>
          </div>
          <Badge variant="success">Действует</Badge>
        </div>

        <div className="p-6 space-y-6 flex-1">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Арендатор</p>
            <p className="text-base font-medium text-slate-900">{tenant?.name || existingContract.tenant_name}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-sm text-slate-600">
              <p>ИНН: {tenant?.inn || '—'}</p>
              <p>КПП: {tenant?.kpp || '—'}</p>
              <p className="sm:col-span-2">Контакт: {tenant?.contact_name || '—'} ({tenant?.phone || '—'})</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Срок действия</p>
              <p className="text-sm font-medium text-slate-900">с {formatDate(existingContract.date_from)} по {formatDate(existingContract.date_to)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Ставка</p>
              <p className="text-sm font-medium text-slate-900">{formatMoney(existingContract.rate_rub_month)} / мес</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Встреча / Подписание</p>
              <p className="text-sm text-slate-700">{existingContract.meeting_date ? formatDate(existingContract.meeting_date) : 'Подписан очно'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Скан с подписью и печатью</p>
              <p className="text-sm text-indigo-600 flex items-center gap-1 break-all">
                <FileText className="w-4 h-4 shrink-0" /> {existingContract.signed_scan_name || 'Скан не загружен'}
              </p>
            </div>
          </div>

          <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
            <p className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <Package className="w-4 h-4" /> Пакет обслуживания
            </p>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge variant="primary" className="text-sm px-2.5 py-1">{activePackage.name}</Badge>
              <span className="text-xs font-medium text-indigo-600 bg-white px-2 py-0.5 rounded border border-indigo-200">
                SLA: {activePackage.sla}
              </span>
            </div>
            <p className="text-sm text-slate-700 mt-2">{activePackage.description}</p>
          </div>
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
          <Button
            variant="secondary"
            className="flex-1"
            icon={<Download className="w-4 h-4" />}
            onClick={() => downloadContractPdf(existingContract.id, `contract-${existingContract.id}.pdf`)}
          >
            Скачать PDF
          </Button>
          <Button variant="danger" className="flex-1" icon={<XCircle className="w-4 h-4" />} onClick={handleTerminate} isLoading={isSubmitting}>
            Расторгнуть договор
          </Button>
        </div>
      </div>
    );
  }

  const mainButtonLabel =
    contractStatus === 'active'
      ? 'Заселить и активировать'
      : contractStatus === 'signing_scheduled'
      ? 'Назначить встречу'
      : 'Сохранить черновик';

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden flex flex-col h-full">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h3 className="text-lg font-semibold text-slate-900">Оформление договора</h3>
          <p className="text-sm text-slate-500 mt-1">Заполните данные для заселения арендатора</p>
        </div>

        <div className="p-6 space-y-5 flex-1 overflow-y-auto">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Select
                label="Арендатор *"
                placeholder="Выберите компанию..."
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                options={tenants.map((t) => ({ value: t.id, label: t.name }))}
              />
            </div>
            <Button variant="secondary" onClick={() => setIsTenantModalOpen(true)}>
              + Новый
            </Button>
          </div>

          {selectedTenant && selectedTenant.reliability_status !== COUNTERPARTY_STATUS.TRUSTED && (
            <div className={`p-3 rounded-lg flex items-start gap-2 border animate-fade-in
              ${selectedTenant.reliability_status === COUNTERPARTY_STATUS.BLACKLIST
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-orange-50 border-orange-200 text-orange-800'}`}
            >
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold">Внимание! {selectedTenant.reliability_status}</p>
                <p className="opacity-90 mt-0.5">Текущий долг: {formatMoney(selectedTenant.debt_amount)}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Срок действия (с) *"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                if (dateTo && e.target.value >= dateTo) setDateTo('');
              }}
              required
            />
            <Input
              label="Срок действия (по) *"
              type="date"
              min={dateFrom || undefined}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              required
            />
          </div>
          <Input label="Арендная ставка (руб/мес) *" type="number" min="1" value={rate} onChange={(e) => setRate(e.target.value)} required />

          <div className="pt-4 border-t border-slate-100">
            <Select
              label="Пакет аренды и услуг"
              value={servicePackage}
              onChange={(e) => setServicePackage(e.target.value)}
              options={Object.values(SERVICE_PACKAGES).map((pkg) => ({
                value: pkg.id,
                label: pkg.name,
              }))}
            />
            <div className="mt-3 bg-indigo-50 border border-indigo-100 rounded-lg p-3 text-sm animate-fade-in">
              <div className="flex items-center justify-between mb-1">
                <p className="font-semibold text-indigo-900">{currentPackage.name}</p>
                <span className="text-xs font-medium text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> SLA: {currentPackage.sla}
                </span>
              </div>
              <p className="text-indigo-700 text-xs">{currentPackage.description}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <Select
              label="Статус договора"
              value={contractStatus}
              onChange={(e) => setContractStatus(e.target.value)}
              options={[
                { value: 'draft', label: 'Черновик (подготовка PDF)' },
                { value: 'signing_scheduled', label: 'Назначена встреча для подписания' },
                { value: 'active', label: 'Действует (подписан)' },
              ]}
            />

            {contractStatus === 'signing_scheduled' && (
              <div className="space-y-3 animate-fade-in bg-blue-50/60 p-4 rounded-lg border border-blue-200">
                <Input
                  label="Дата и время очного выезда / подписания *"
                  type="datetime-local"
                  min={nowLocal}
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  required
                />
                <p className="text-xs text-blue-700">
                  На очной встрече стороны подписывают бумажный оригинал договора. После подписания переключите статус на «Действует (подписан)».
                </p>
              </div>
            )}

            {contractStatus === 'active' && (
              <div className="space-y-3 animate-fade-in bg-emerald-50/50 p-4 rounded-lg border border-emerald-200">
                <label className="block text-sm font-medium text-slate-700">
                  Скан подписанного оригинала (с подписью и печатью)
                </label>
                <p className="text-xs text-slate-500">
                  Загрузите готовый отсканированный договор для архива (форматы PDF, JPG, PNG).
                </p>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={handleScanChange}
                  className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition"
                />
                {scanFile && (
                  <p className="mt-2 text-sm text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Выбран файл: {scanFile.name}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
          <Button
            variant="secondary"
            className="flex-1"
            icon={<FileText className="w-4 h-4" />}
            onClick={handleGeneratePdf}
            isLoading={isSubmitting}
          >
            Сформировать PDF
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            icon={<ShieldCheck className="w-4 h-4" />}
            onClick={handleSaveAndActivate}
            isLoading={isSubmitting}
          >
            {mainButtonLabel}
          </Button>
        </div>
      </div>

      <TenantForm
        isOpen={isTenantModalOpen}
        onClose={() => setIsTenantModalOpen(false)}
        onTenantAdded={(newId) => setSelectedTenantId(newId)}
      />
    </>
  );
}