import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, RotateCcw, FileText, ExternalLink, Download, Calendar } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatArea } from '../../utils/format';
import {
  TEMP_MODES, TEMP_MODE_LABELS, PAGE_SIZE, WAREHOUSE_STATUS,
} from '../../utils/constants';
import PnLSummary from '../../components/domain/PnLSummary';
import WarehouseForm from '../../components/domain/WarehouseForm';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';

const STATUS_VARIANTS = {
  [WAREHOUSE_STATUS.FREE]: 'success',
  [WAREHOUSE_STATUS.OCCUPIED]: 'info',
  [WAREHOUSE_STATUS.REPAIR]: 'warning',
  [WAREHOUSE_STATUS.EMERGENCY]: 'danger',
};

export default function WarehousesPage() {
  const {
    premises, contracts, activeComplex, selectedMonth, setSelectedMonth,
    downloadSummaryReportPdf, downloadContractPdf,
  } = useAppContext();
  const toast = useToast();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [isDownloading, setIsDownloading] = useState(false);

  const [search, setSearch] = useState('');
  const [filterBuilding, setFilterBuilding] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterTemp, setFilterTemp] = useState('');

  const availableBuildings = useMemo(() => {
    const filtered = activeComplex === 'Все комплексы'
      ? premises
      : premises.filter((p) => p.complex === activeComplex);

    return ['Все корпуса', ...new Set(filtered.map((p) => p.building).filter(Boolean))];
  }, [premises, activeComplex]);

  const resetFilters = () => {
    setSearch('');
    setFilterBuilding('');
    setFilterStatus('');
    setFilterTemp('');
    setPage(1);
  };

  const handleDownloadPdf = async () => {
    setIsDownloading(true);
    try {
      await downloadSummaryReportPdf(activeComplex, selectedMonth);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleContractPdf = async (p) => {
    const contractId = typeof p.contract === 'object' ? p.contract?.id : p.contract;
    if (!contractId) {
      toast.error('У этого помещения нет договора');
      return;
    }
    await downloadContractPdf(contractId, `contract-${contractId}.pdf`);
  };

  const filteredPremises = useMemo(() => {
    return premises.filter((p) => {
      if (activeComplex !== 'Все комплексы' && p.complex !== activeComplex) return false;
      if (search && !p.number.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterBuilding && filterBuilding !== 'Все корпуса' && p.building !== filterBuilding) return false;
      if (filterStatus && p.status !== filterStatus) return false;
      if (filterTemp && p.temp_mode !== filterTemp) return false;
      return true;
    });
  }, [premises, activeComplex, search, filterBuilding, filterStatus, filterTemp]);

  const totalPages = Math.ceil(filteredPremises.length / PAGE_SIZE);
  const currentPremises = filteredPremises.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const formatPremiseTitle = (p) => {
    if (!p?.number) return 'Бокс';
    return String(p.number).toLowerCase().includes('бокс') ? p.number : `Бокс ${p.number}`;
  };

  const renderContractColumn = (p) => {
    if (p.status === 'Ремонт' || p.status === 'Аварийное') {
      return <span className="text-slate-400 font-medium">—</span>;
    }

    const contractId = typeof p.contract === 'object' ? p.contract?.id : p.contract;
    const contract = contractId ? contracts.find((c) => String(c.id) === String(contractId)) : null;

    if (p.status === 'Свободен' && !contract) {
      return (
        <Link to={`/manager/warehouses/${p.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 border border-slate-200 px-2.5 py-1 rounded-md transition">
          Оформить
        </Link>
      );
    }

    if (contract && (contract.status === 'draft' || contract.status === 'signing_scheduled')) {
      const label = contract.status === 'draft' ? 'Черновик' : 'Встреча';
      return (
        <button
          onClick={() => handleContractPdf(p)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:text-orange-800 bg-orange-50 px-2.5 py-1 rounded-md transition"
        >
          <FileText className="w-4 h-4" /> {label} · PDF
        </button>
      );
    }

    if (contract && contract.status === 'active') {
      return (
        <button
          onClick={() => handleContractPdf(p)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md transition"
        >
          <FileText className="w-4 h-4" /> PDF
        </button>
      );
    }

    return (
      <Link to={`/manager/warehouses/${p.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 border border-slate-200 px-2.5 py-1 rounded-md transition">
        Оформить
      </Link>
    );
  };

  return (
    <div className="animate-fade-in pb-10">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Складские помещения</h1>
          <p className="text-sm text-slate-500 mt-1">Реестр объектов, техническая паспортизация и аренда</p>
        </div>
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || new Date().toISOString().slice(0, 7))}
              title="Период P&L и отчёта"
              className="text-sm font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer w-full sm:w-auto"
            />
          </div>
          <Button
            variant="secondary"
            icon={<Download className="w-4 h-4" />}
            onClick={handleDownloadPdf}
            isLoading={isDownloading}
            className="w-full sm:w-auto justify-center"
          >
            Скачать отчёт (PDF)
          </Button>
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setIsFormOpen(true)} className="w-full sm:w-auto justify-center">
            Добавить склад
          </Button>
        </div>
      </div>

      <PnLSummary />

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-soft mb-6 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-3 items-end">
        <div className="w-full lg:w-64">
          <Input
            placeholder="Поиск по номеру..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

        <div className="w-full lg:w-48">
          <Select
            placeholder="Все корпуса"
            value={filterBuilding}
            onChange={(e) => { setFilterBuilding(e.target.value); setPage(1); }}
            options={availableBuildings.map((b) => ({ value: b, label: b }))}
          />
        </div>

        <div className="w-full lg:w-44">
          <Select
            placeholder="Все статусы"
            value={filterStatus}
            onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
            options={Object.values(WAREHOUSE_STATUS).map((s) => ({ value: s, label: s }))}
          />
        </div>

        <div className="w-full lg:w-48">
          <Select
            placeholder="Все режимы"
            value={filterTemp}
            onChange={(e) => { setFilterTemp(e.target.value); setPage(1); }}
            options={TEMP_MODES.map((t) => ({ value: t.value, label: t.label }))}
          />
        </div>

        <Button variant="ghost" onClick={resetFilters} icon={<RotateCcw className="w-4 h-4" />} className="w-full lg:w-auto justify-center">
          Сбросить
        </Button>
      </div>

      {currentPremises.length > 0 ? (
        <div className="flex flex-col gap-4">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Номер</TableHead>
                  <TableHead>Корпус</TableHead>
                  <TableHead>Площадь</TableHead>
                  <TableHead>Темп. режим</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Договор</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentPremises.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-semibold text-slate-900">{p.number}</TableCell>
                    <TableCell>{p.building}</TableCell>
                    <TableCell>{formatArea(p.area)}</TableCell>
                    <TableCell className="text-sm text-slate-500">{TEMP_MODE_LABELS[p.temp_mode] || p.temp_mode}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANTS[p.status] || 'neutral'}>
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{renderContractColumn(p)}</TableCell>
                    <TableCell className="text-right">
                      <Link to={`/manager/warehouses/${p.id}`}>
                        <Button variant="secondary" size="sm" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                          Открыть
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden flex flex-col gap-3">
            {currentPremises.map((p) => (
              <div key={p.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-soft flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{formatPremiseTitle(p)}</h3>
                    <p className="text-sm text-slate-500">{p.building} · {p.complex}</p>
                  </div>
                  <Badge variant={STATUS_VARIANTS[p.status] || 'neutral'}>
                    {p.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <div>
                    <span className="text-slate-400 text-xs block mb-0.5">Площадь</span>
                    <span className="font-medium text-slate-900">{formatArea(p.area)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-xs block mb-0.5">Темп. режим</span>
                    <span className="font-medium text-slate-900 truncate block" title={TEMP_MODE_LABELS[p.temp_mode]}>
                      {TEMP_MODE_LABELS[p.temp_mode]}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  {renderContractColumn(p)}
                  <Link to={`/manager/warehouses/${p.id}`} className="flex-1">
                    <Button variant="primary" className="w-full justify-center" size="sm" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                      Открыть
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center bg-white px-4 py-3 border border-slate-200 rounded-xl shadow-soft gap-3">
            <span className="text-sm text-slate-500">
              Всего найдено: <span className="font-semibold text-slate-900">{filteredPremises.length}</span> помещений
            </span>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </div>
        </div>
      ) : (
        <EmptyState
          title="Помещения не найдены"
          description="По вашему запросу нет подходящих складов. Попробуйте изменить фильтры."
          action={<Button onClick={resetFilters} variant="secondary">Сбросить фильтры</Button>}
        />
      )}

      <WarehouseForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} />
    </div>
  );
}