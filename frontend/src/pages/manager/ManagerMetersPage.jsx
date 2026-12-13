import { useState, useMemo } from 'react';
import { Eye, Check, X, Zap, Droplet, Flame, Search } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatNumber, formatDate } from '../../utils/format';
import {
  READING_STATUS, METER_TYPE, METER_TYPE_UNIT, PAGE_SIZE,
} from '../../utils/constants';
import MeterPhotoModal from '../../components/domain/MeterPhotoModal';
import RejectReasonModal from '../../components/domain/RejectReasonModal';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Input from '../../components/ui/Input';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';

const STATUS_VARIANTS = {
  [READING_STATUS.PENDING]: 'info',
  [READING_STATUS.ACCEPTED]: 'success',
  [READING_STATUS.REJECTED]: 'danger',
};

const METER_ICONS = {
  [METER_TYPE.ELECTRICITY]: <Zap className="w-4 h-4 text-amber-500" />,
  [METER_TYPE.WATER]: <Droplet className="w-4 h-4 text-blue-500" />,
  [METER_TYPE.HEATING]: <Flame className="w-4 h-4 text-orange-500" />,
};

export default function ManagerMetersPage() {
  const { readings, meters, premises, tenants, contracts, activeComplex, acceptReading } = useAppContext();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('pending');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterType, setFilterType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [processingId, setProcessingId] = useState(null);

  const [selectedReading, setSelectedReading] = useState(null);
  const [rejectId, setRejectId] = useState(null);

  const resetFilters = () => {
    setFilterStatus('');
    setFilterType('');
    setSearch('');
    setPage(1);
  };

  const pendingCount = useMemo(() => {
    return readings.filter((r) => r.status === READING_STATUS.PENDING).length;
  }, [readings]);

  const enrichedReadings = useMemo(() => {
    return readings.map((r) => {
      const meter = meters.find((m) => String(m.id) === String(r.meter_id)) || {};
      const p = premises.find((pr) => String(pr.id) === String(meter.premises_id)) || {};

      let tenant = tenants.find((t) => String(t.id) === String(r.tenant_id));

      if (!tenant && p.id) {
        const activeContract = contracts.find(
          (c) => String(c.premises_id) === String(p.id) && ['active', 'signing_scheduled'].includes(c.status)
        );
        if (activeContract) {
          tenant = tenants.find((t) => String(t.id) === String(activeContract.tenant_id));
        }
      }
      tenant = tenant || {};

      return { reading: r, meter, premises: p, tenant };
    }).filter((item) => {
      if (activeTab === 'pending' && item.reading.status !== READING_STATUS.PENDING) return false;
      if (activeComplex !== 'Все комплексы' && item.premises.complex !== activeComplex) return false;
      if (search && !item.premises.number?.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterStatus && item.reading.status !== filterStatus) return false;
      if (filterType && item.meter.type !== filterType) return false;
      return true;
    }).sort((a, b) => new Date(b.reading.date) - new Date(a.reading.date));
  }, [readings, meters, premises, tenants, contracts, activeComplex, activeTab, search, filterStatus, filterType]);

  const totalPages = Math.ceil(enrichedReadings.length / PAGE_SIZE);
  const currentReadings = enrichedReadings.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleAccept = async (id) => {
    setProcessingId(id);
    try {
      await acceptReading(id);
      toast.success('Показания успешно приняты');
      setSelectedReading(null);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectClick = (reading) => {
    setSelectedReading(null);
    setRejectId(reading.id);
  };

  const formatPremiseTitle = (p) => {
    if (!p?.number) return '—';
    return String(p.number).toLowerCase().includes('бокс') ? p.number : `Бокс ${p.number}`;
  };

  return (
    <div className="animate-fade-in pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Проверка показаний</h1>
          <p className="text-sm text-slate-500 mt-1">Прием и валидация данных с приборов учета</p>
        </div>
      </div>

      <div className="flex gap-2 mb-4 bg-slate-200/50 p-1 rounded-xl w-full max-w-md">
        <button
          onClick={() => { setActiveTab('pending'); setPage(1); }}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === 'pending' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Требуют проверки ({pendingCount})
        </button>
        <button
          onClick={() => { setActiveTab('all'); setPage(1); }}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Все показания / Архив
        </button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-soft mb-6 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-3 items-end">
        <div className="w-full lg:w-56">
          <Input
            placeholder="Поиск по номеру..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

        <div className="w-full lg:w-44">
          <Select
            placeholder="Все статусы"
            value={filterStatus}
            onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
            options={Object.values(READING_STATUS).map((s) => ({ value: s, label: s }))}
          />
        </div>

        <div className="w-full lg:w-48">
          <Select
            placeholder="Все приборы"
            value={filterType}
            onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
            options={Object.values(METER_TYPE).map((t) => ({ value: t, label: t }))}
          />
        </div>

        <Button variant="ghost" onClick={resetFilters} icon={<X className="w-4 h-4" />} className="w-full lg:w-auto justify-center">
          Сбросить
        </Button>
      </div>

      {currentReadings.length > 0 ? (
        <div className="flex flex-col gap-4">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Дата подачи</TableHead>
                  <TableHead>Помещение</TableHead>
                  <TableHead>Арендатор</TableHead>
                  <TableHead>Прибор</TableHead>
                  <TableHead className="text-right">Предыдущее</TableHead>
                  <TableHead className="text-right">Текущее</TableHead>
                  <TableHead className="text-center">Фото</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentReadings.map(({ reading, meter, premises: p, tenant }) => {
                  const unit = METER_TYPE_UNIT[meter.type] || '';
                  const diff = Number(reading.current_value) - Number(reading.previous_value);

                  return (
                    <TableRow key={reading.id}>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(reading.date)}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-slate-900">{p.number || '—'}</div>
                        <div className="text-xs text-slate-500">{p.building || '—'}</div>
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">{tenant.name || '—'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {METER_ICONS[meter.type]}
                          <div>
                            <div className="font-medium text-slate-900">{meter.type || '—'}</div>
                            <div className="text-xs font-mono text-slate-500">{meter.serial_number || '—'}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-slate-500">
                        {formatNumber(reading.previous_value)} <span className="text-xs">{unit}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-medium text-slate-900">
                          {formatNumber(reading.current_value)} <span className="text-xs text-slate-500">{unit}</span>
                        </div>
                        <div className="text-xs text-indigo-600 font-medium">
                          {diff >= 0 ? `+${formatNumber(diff)}` : formatNumber(diff)}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {reading.photo_url ? (
                          <button
                            onClick={() => setSelectedReading({ reading, meter, premises: p, tenant })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-md hover:bg-indigo-100 transition"
                          >
                            <Eye className="w-3.5 h-3.5" /> Фото
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Нет фото</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant={STATUS_VARIANTS[reading.status] || 'neutral'}>
                            {reading.status}
                          </Badge>
                          {reading.status === READING_STATUS.REJECTED && reading.rejection_reason && (
                            <span className="text-[10px] text-red-500 max-w-[140px] leading-tight" title={reading.rejection_reason}>
                              {reading.rejection_reason}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {reading.status === READING_STATUS.PENDING ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => handleAccept(reading.id)}
                              title="Принять"
                              isLoading={processingId === reading.id}
                            >
                              <Check className="w-4 h-4" />
                            </Button>
                            <Button variant="danger" size="sm" onClick={() => handleRejectClick(reading)} title="Отклонить">
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">
                            {reading.status === READING_STATUS.ACCEPTED ? 'Подтверждено' : 'Отклонено'}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden flex flex-col gap-3">
            {currentReadings.map(({ reading, meter, premises: p, tenant }) => {
              const unit = METER_TYPE_UNIT[meter.type] || '';
              const diff = Number(reading.current_value) - Number(reading.previous_value);
              return (
                <div key={reading.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-soft flex flex-col gap-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-slate-900 leading-tight">{formatPremiseTitle(p)} ({p.building || '—'})</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{tenant.name || '—'}</p>
                    </div>
                    <Badge variant={STATUS_VARIANTS[reading.status] || 'neutral'} className="text-[10px]">
                      {reading.status}
                    </Badge>
                  </div>

                  <div className="text-xs text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <span className="font-medium">Дата подачи:</span> {formatDate(reading.date)}
                  </div>

                  <div className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    {METER_ICONS[meter.type]}
                    <div>
                      <p className="text-sm font-medium text-slate-900">{meter.type || '—'}</p>
                      <p className="text-xs text-slate-500 font-mono">№ {meter.serial_number || '—'}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-2 rounded-lg">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Пред.</span>
                      <span className="font-medium text-slate-600">{formatNumber(reading.previous_value)} <span className="text-[10px]">{unit}</span></span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Текущее</span>
                      <span className="font-bold text-indigo-600">{formatNumber(reading.current_value)} <span className="text-[10px]">{unit}</span></span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase block">Расход</span>
                      <span className="font-medium text-emerald-600">
                        {diff >= 0 ? `+${formatNumber(diff)}` : formatNumber(diff)}
                      </span>
                    </div>
                  </div>

                  {reading.status === READING_STATUS.REJECTED && reading.rejection_reason && (
                    <div className="text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-100">
                      <span className="font-semibold">Причина: </span>{reading.rejection_reason}
                    </div>
                  )}

                  <div className="flex gap-2 pt-1 mt-auto">
                    {reading.photo_url ? (
                      <Button variant="secondary" size="sm" className="flex-1 justify-center" onClick={() => setSelectedReading({ reading, meter, premises: p, tenant })}>
                        <Eye className="w-4 h-4 mr-1" /> Фото
                      </Button>
                    ) : (
                      <div className="flex-1 flex items-center justify-center text-xs text-slate-400 border border-slate-200 rounded-lg bg-slate-50 py-1.5">
                        Нет фото
                      </div>
                    )}

                    {reading.status === READING_STATUS.PENDING && (
                      <>
                        <Button variant="success" size="sm" className="flex-1 justify-center" onClick={() => handleAccept(reading.id)} isLoading={processingId === reading.id}>
                          <Check className="w-4 h-4 mr-1" /> Принять
                        </Button>
                        <Button variant="danger" size="sm" className="flex-1 justify-center" onClick={() => handleRejectClick(reading)}>
                          <X className="w-4 h-4 mr-1" /> Отклонить
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center bg-white px-4 py-3 border border-slate-200 rounded-xl shadow-soft gap-3">
            <span className="text-sm text-slate-500">
              Всего найдено: <span className="font-semibold text-slate-900">{enrichedReadings.length}</span> показаний
            </span>
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </div>
      ) : (
        <EmptyState
          title="Показаний не найдено"
          description={activeTab === 'pending' ? 'Нет новых показаний, требующих проверки.' : 'По вашему запросу нет данных.'}
          action={activeTab === 'all' ? <Button onClick={resetFilters} variant="secondary">Сбросить фильтры</Button> : null}
        />
      )}

      <MeterPhotoModal
        isOpen={!!selectedReading}
        onClose={() => setSelectedReading(null)}
        data={selectedReading}
        onAccept={handleAccept}
        onReject={handleRejectClick}
        isSubmitting={processingId === selectedReading?.reading?.id}
      />

      <RejectReasonModal
        isOpen={!!rejectId}
        onClose={() => setRejectId(null)}
        readingId={rejectId}
      />
    </div>
  );
}