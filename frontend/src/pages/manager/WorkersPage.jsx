import { useState, useMemo } from 'react';
import { Search, RotateCcw, Plus, Star, HardHat, Archive, RefreshCcw } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { WORKER_SPECIALTIES, PAGE_SIZE } from '../../utils/constants';
import WorkerForm from '../../components/domain/WorkerForm';
import WorkerModal from '../../components/domain/WorkerModal';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';

export default function WorkersPage() {
  const { workers, getWorkerStats, toggleWorkerActive } = useAppContext();

  const [search, setSearch] = useState('');
  const [filterSpecialty, setFilterSpecialty] = useState('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState('active'); // 'active', 'archived', 'all'

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState(null);

  const resetFilters = () => {
    setSearch('');
    setFilterSpecialty('');
    setPage(1);
  };

  const filteredWorkers = useMemo(() => {
    return workers.filter(w => {
      if (activeTab === 'active' && w.is_active === false) return false;
      if (activeTab === 'archived' && w.is_active !== false) return false;

      const matchesSearch = 
        w.full_name.toLowerCase().includes(search.toLowerCase()) || 
        w.phone.includes(search);
      
      if (!matchesSearch) return false;
      if (filterSpecialty && w.specialty !== filterSpecialty) return false;

      return true;
    });
  }, [workers, search, filterSpecialty, activeTab]);

  const totalPages = Math.ceil(filteredWorkers.length / PAGE_SIZE);
  const currentWorkers = filteredWorkers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleToggleActive = async (worker) => {
    const newStatus = worker.is_active === false;
    const msg = newStatus ? 'Восстановить сотрудника?' : 'Отправить сотрудника в архив?';
    if (window.confirm(msg)) {
      try {
        await toggleWorkerActive(worker.id, newStatus);
      } catch {
        // Ошибка обрабатывается в AppContext
      }
    }
  };

  return (
    <div className="animate-fade-in pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Сотрудники и исполнители</h1>
          <p className="text-sm text-slate-500 mt-1">Управление рабочим персоналом и контроль качества</p>
        </div>
        <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setIsFormOpen(true)} className="w-full sm:w-auto justify-center">
          Добавить сотрудника
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-4">
        {/* Табы */}
        <div className="flex bg-slate-100 p-1 rounded-lg w-full max-w-sm">
          <button onClick={() => { setActiveTab('active'); setPage(1); }} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition ${activeTab === 'active' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}>Активные</button>
          <button onClick={() => { setActiveTab('archived'); setPage(1); }} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition ${activeTab === 'archived' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}>В архиве</button>
          <button onClick={() => { setActiveTab('all'); setPage(1); }} className={`flex-1 py-1.5 text-sm font-medium rounded-md transition ${activeTab === 'all' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}>Все</button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-soft mb-6 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-3 items-end">
        <div className="w-full lg:w-72">
          <Input 
            placeholder="Поиск по ФИО или телефону..." 
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        
        <div className="w-full lg:w-56">
          <Select 
            placeholder="Все специализации"
            value={filterSpecialty}
            onChange={(e) => { setFilterSpecialty(e.target.value); setPage(1); }}
            options={WORKER_SPECIALTIES.map(s => ({ value: s, label: s }))}
          />
        </div>

        <Button variant="ghost" onClick={resetFilters} icon={<RotateCcw className="w-4 h-4" />} className="w-full lg:w-auto justify-center">
          Сбросить
        </Button>
      </div>

      {currentWorkers.length > 0 ? (
        <div className="flex flex-col gap-4">
          
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Сотрудник</TableHead>
                  <TableHead>Специализация</TableHead>
                  <TableHead>Телефон</TableHead>
                  <TableHead className="text-center">В работе</TableHead>
                  <TableHead className="text-center">Выполнено</TableHead>
                  <TableHead>Рейтинг качества</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentWorkers.map(worker => {
                  const stats = getWorkerStats(worker.id);
                  const isArchived = worker.is_active === false;
                  return (
                    <TableRow key={worker.id} className={isArchived ? 'opacity-60 bg-slate-50' : ''}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isArchived ? 'bg-slate-200 text-slate-500' : 'bg-slate-100 text-slate-500'}`}>
                            <HardHat className="w-4 h-4" />
                          </div>
                          <span className="font-semibold text-slate-900">{worker.full_name}</span>
                          {isArchived && <Badge variant="neutral">Архив</Badge>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="primary">{worker.specialty}</Badge>
                      </TableCell>
                      <TableCell className="text-slate-600">{worker.phone}</TableCell>
                      <TableCell className="text-center font-medium text-orange-600">{stats.inProgress}</TableCell>
                      <TableCell className="text-center font-medium text-emerald-600">{stats.completed}</TableCell>
                      <TableCell>
                        {stats.completed > 0 ? (
                          <div className="inline-flex items-center gap-1 font-bold text-amber-500 bg-amber-50 px-2 py-0.5 rounded-md">
                            <Star className="w-3.5 h-3.5 fill-amber-500" /> 
                            {stats.avgRating.toFixed(1)}
                          </div>
                        ) : (
                          <span className="text-sm text-slate-400">Нет оценок</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="secondary" size="sm" onClick={() => setSelectedWorker(worker)}>
                            История работ
                          </Button>
                          <Button 
                            variant={isArchived ? 'primary' : 'secondary'} 
                            size="sm" 
                            onClick={() => handleToggleActive(worker)} 
                            title={isArchived ? "Восстановить" : "В архив"}
                          >
                            {isArchived ? <RefreshCcw className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden flex flex-col gap-3">
            {currentWorkers.map(worker => {
              const stats = getWorkerStats(worker.id);
              const isArchived = worker.is_active === false;
              return (
                <div key={worker.id} className={`bg-white p-4 rounded-xl border border-slate-200 shadow-soft flex flex-col gap-3 ${isArchived ? 'opacity-60' : ''}`}>
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${isArchived ? 'bg-slate-200' : 'bg-slate-100 text-slate-500'}`}>
                        <HardHat className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900 leading-tight">{worker.full_name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">{worker.phone}</p>
                      </div>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleToggleActive(worker)} 
                      className={`px-2 ${isArchived ? 'text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50' : 'text-red-500 hover:text-red-700 hover:bg-red-50'}`}
                    >
                      {isArchived ? <RefreshCcw className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                    </Button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Badge variant="primary">{worker.specialty}</Badge>
                    {isArchived && <Badge variant="neutral">Архив</Badge>}
                  </div>
                  
                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-sm">
                    <div className="text-center flex-1">
                      <span className="block text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">В работе</span>
                      <span className="font-bold text-orange-600">{stats.inProgress}</span>
                    </div>
                    <div className="w-px h-6 bg-slate-200"></div>
                    <div className="text-center flex-1">
                      <span className="block text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Выполнено</span>
                      <span className="font-bold text-emerald-600">{stats.completed}</span>
                    </div>
                    <div className="w-px h-6 bg-slate-200"></div>
                    <div className="text-center flex-1">
                      <span className="block text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Рейтинг</span>
                      <span className="font-bold text-amber-500 flex justify-center items-center gap-0.5">
                        <Star className="w-3.5 h-3.5 fill-amber-500" /> 
                        {stats.completed > 0 ? stats.avgRating.toFixed(1) : '—'}
                      </span>
                    </div>
                  </div>

                  <Button variant="secondary" className="w-full mt-1" onClick={() => setSelectedWorker(worker)}>
                    История работ
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center bg-white px-4 py-3 border border-slate-200 rounded-xl shadow-soft gap-3">
            <span className="text-sm text-slate-500">
              Всего найдено: <span className="font-semibold text-slate-900">{filteredWorkers.length}</span> сотрудников
            </span>
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </div>
      ) : (
        <EmptyState 
          title="Сотрудники не найдены" 
          description="По вашему запросу нет сотрудников. Попробуйте изменить фильтры."
          action={<Button onClick={resetFilters} variant="secondary">Сбросить фильтры</Button>}
        />
      )}

      <WorkerForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} />
      
      <WorkerModal 
        isOpen={!!selectedWorker} 
        onClose={() => setSelectedWorker(null)} 
        worker={selectedWorker}
      />
    </div>
  );
}