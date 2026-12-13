import { useState, useMemo } from 'react';
import { Plus, Search, RotateCcw, Star, HardHat } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { formatMoney, formatDate } from '../../utils/format';
import {
  REQUEST_STATUS, URGENCY, URGENCY_LABELS, PAGE_SIZE, REQUEST_CATEGORIES,
} from '../../utils/constants';
import CreateRequestModal from '../../components/domain/CreateRequestModal';
import RequestModal from '../../components/domain/RequestModal';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';

const URGENCY_VARIANTS = {
  [URGENCY.EMERGENCY]: 'danger',
  [URGENCY.URGENT]: 'warning',
  [URGENCY.PLANNED]: 'neutral',
};

const STATUS_VARIANTS = {
  [REQUEST_STATUS.NEW]: 'info',
  [REQUEST_STATUS.IN_PROGRESS]: 'warning',
  [REQUEST_STATUS.CHECKING]: 'primary',
  [REQUEST_STATUS.COMPLETED]: 'success',
  [REQUEST_STATUS.CANCELLED]: 'neutral',
};

const STATUS_ORDER = {
  [REQUEST_STATUS.NEW]: 0,
  [REQUEST_STATUS.CHECKING]: 1,
  [REQUEST_STATUS.IN_PROGRESS]: 2,
  [REQUEST_STATUS.COMPLETED]: 3,
  [REQUEST_STATUS.CANCELLED]: 4,
};

export default function ManagerRequestsPage() {
  const { requests, premises, tenants, contracts, workers, activeComplex } = useAppContext();

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterUrgency, setFilterUrgency] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);

  const resetFilters = () => {
    setSearch('');
    setFilterStatus('');
    setFilterUrgency('');
    setFilterCategory('');
    setPage(1);
  };

  const enrichedRequests = useMemo(() => {
    return requests.map((r) => {
      const p = premises.find((pr) => String(pr.id) === String(r.premises_id)) || {};
      const contract = contracts.find(
        (c) => String(c.premises_id) === String(p.id) && ['active', 'signing_scheduled'].includes(c.status)
      );
      const tenant = contract ? tenants.find((t) => String(t.id) === String(contract.tenant_id)) : null;
      const worker = workers.find((w) => String(w.id) === String(r.worker_id));

      return { request: r, premises: p, tenant, worker };
    }).filter((item) => {
      if (activeComplex !== 'Все комплексы' && item.premises.complex !== activeComplex) return false;
      if (search && !item.request.title.toLowerCase().includes(search.toLowerCase()) && !String(item.request.id).toLowerCase().includes(search.toLowerCase())) return false;
      if (filterStatus && item.request.status !== filterStatus) return false;
      if (filterUrgency && item.request.urgency !== filterUrgency) return false;
      if (filterCategory && item.request.category !== filterCategory) return false;
      return true;
    }).sort((a, b) => {
      const orderA = STATUS_ORDER[a.request.status] ?? 99;
      const orderB = STATUS_ORDER[b.request.status] ?? 99;
      if (orderA !== orderB) return orderA - orderB;
      return new Date(b.request.created_at) - new Date(a.request.created_at);
    });
  }, [requests, premises, contracts, tenants, workers, activeComplex, search, filterStatus, filterUrgency, filterCategory]);

  const totalPages = Math.ceil(enrichedRequests.length / PAGE_SIZE);
  const currentRequests = enrichedRequests.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const formatPremiseTitle = (p) => {
    if (!p?.number) return '—';
    return String(p.number).toLowerCase().includes('бокс') ? p.number : `Бокс ${p.number}`;
  };

  return (
    <div className="animate-fade-in pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Заявки на обслуживание</h1>
          <p className="text-sm text-slate-500 mt-1">Диспетчерская ремонтов, назначение рабочих и приёмка</p>
        </div>
        <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setIsCreateOpen(true)} className="w-full sm:w-auto justify-center">
          Создать заявку
        </Button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-soft mb-6 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-3 items-end">
        <div className="w-full lg:w-56">
          <Input
            placeholder="Поиск по теме или ID..."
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
            options={Object.values(REQUEST_STATUS).map((s) => ({ value: s, label: s }))}
          />
        </div>

        <div className="w-full lg:w-48">
          <Select
            placeholder="Все категории"
            value={filterCategory}
            onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
            options={REQUEST_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
        </div>

        <div className="w-full lg:w-44">
          <Select
            placeholder="Вся срочность"
            value={filterUrgency}
            onChange={(e) => { setFilterUrgency(e.target.value); setPage(1); }}
            options={Object.values(URGENCY).map((u) => ({ value: u, label: URGENCY_LABELS[u] }))}
          />
        </div>

        <Button variant="ghost" onClick={resetFilters} icon={<RotateCcw className="w-4 h-4" />} className="w-full lg:w-auto justify-center">
          Сбросить
        </Button>
      </div>

      {currentRequests.length > 0 ? (
        <div className="flex flex-col gap-4">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>№ / Дата</TableHead>
                  <TableHead>Помещение</TableHead>
                  <TableHead>Услуга и тема</TableHead>
                  <TableHead>Срочность</TableHead>
                  <TableHead>Исполнитель</TableHead>
                  <TableHead>Стоимость</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentRequests.map(({ request, premises: p, worker }) => (
                  <TableRow key={request.id} className={request.status === REQUEST_STATUS.CANCELLED ? 'opacity-60' : ''}>
                    <TableCell>
                      <div className="font-semibold text-slate-900">{request.id}</div>
                      <div className="text-xs text-slate-500">{formatDate(request.created_at)}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-900">{p.number || request.premises_number || '—'}</div>
                      <div className="text-xs text-slate-500">{p.building || '—'}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-900 truncate max-w-[200px]" title={request.title}>
                        {request.title}
                      </div>
                      <div className="mt-1">
                        <Badge variant="primary" className="text-[10px] px-1.5 py-0">{request.category || '—'}</Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={URGENCY_VARIANTS[request.urgency] || 'neutral'}>
                        {request.urgency}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {worker ? (
                        <div className="flex items-center gap-1.5 text-sm text-slate-700">
                          <HardHat className="w-3.5 h-3.5 text-slate-400" /> {worker.full_name.split(' ')[0]}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Не назначен</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {request.repair_cost ? (
                        <span className="font-medium text-slate-900">{formatMoney(request.repair_cost)}</span>
                      ) : (
                        <span className="text-slate-400 text-sm">Не указана</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={STATUS_VARIANTS[request.status] || 'neutral'}>
                          {request.status}
                        </Badge>
                        {request.status === REQUEST_STATUS.COMPLETED && request.quality_rating && (
                          <span className="flex items-center gap-0.5 text-xs font-bold text-amber-500 mt-0.5">
                            <Star className="w-3 h-3 fill-amber-500" /> {request.quality_rating}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setSelectedRequest(request)}>
                          {request.status === REQUEST_STATUS.CHECKING ? 'Проверить' : 'Посмотреть'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden flex flex-col gap-3">
            {currentRequests.map(({ request, premises: p, worker }) => (
              <div key={request.id} className={`bg-white p-4 rounded-xl border border-slate-200 shadow-soft flex flex-col gap-3 ${request.status === REQUEST_STATUS.CANCELLED ? 'opacity-60' : ''}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{request.id}</span>
                      <span className="text-xs text-slate-400">{formatDate(request.created_at)}</span>
                    </div>
                    <h3 className="font-semibold text-slate-900 leading-tight">{request.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{formatPremiseTitle(p)} ({p.building || '—'})</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge variant={STATUS_VARIANTS[request.status] || 'neutral'} className="text-[10px]">
                      {request.status}
                    </Badge>
                    {request.status === REQUEST_STATUS.COMPLETED && request.quality_rating && (
                      <span className="flex items-center gap-0.5 text-[10px] font-bold text-amber-500">
                        <Star className="w-3 h-3 fill-amber-500" /> {request.quality_rating}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-1">
                  <Badge variant="primary" className="text-[10px] px-1.5 py-0">{request.category || '—'}</Badge>
                  <Badge variant={URGENCY_VARIANTS[request.urgency] || 'neutral'} className="text-[10px] px-1.5 py-0">{request.urgency}</Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-sm mt-1">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase block">Исполнитель</span>
                    <span className="font-medium text-slate-700 truncate block">
                      {worker ? `${worker.full_name.split(' ')[0]} ${worker.full_name.split(' ')[1]?.[0]}.` : 'Не назначен'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase block">Стоимость</span>
                    <span className="font-bold text-slate-900">
                      {request.repair_cost ? formatMoney(request.repair_cost) : '—'}
                    </span>
                  </div>
                </div>

                <Button variant="secondary" className="w-full mt-1" onClick={() => setSelectedRequest(request)}>
                  {request.status === REQUEST_STATUS.CHECKING ? 'Проверить работу' : 'Посмотреть детали'}
                </Button>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center bg-white px-4 py-3 border border-slate-200 rounded-xl shadow-soft gap-3">
            <span className="text-sm text-slate-500">
              Всего найдено: <span className="font-semibold text-slate-900">{enrichedRequests.length}</span> заявок
            </span>
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </div>
      ) : (
        <EmptyState
          title="Заявок не найдено"
          description="По вашему запросу нет активных или завершенных заявок."
          action={<Button onClick={resetFilters} variant="secondary">Сбросить фильтры</Button>}
        />
      )}

      <CreateRequestModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />

      <RequestModal
        key={selectedRequest?.id}
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        request={selectedRequest}
        premises={premises.find((p) => String(p.id) === String(selectedRequest?.premises_id))}
        tenant={selectedRequest ? enrichedRequests.find((e) => String(e.request.id) === String(selectedRequest.id))?.tenant : null}
      />
    </div>
  );
}