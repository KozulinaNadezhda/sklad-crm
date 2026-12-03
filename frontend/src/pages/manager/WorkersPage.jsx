import { useState, useMemo } from 'react';
import { Search, RotateCcw, Plus, Star, HardHat } from 'lucide-react';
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
  const { workers, getWorkerStats } = useAppContext();

  const [search, setSearch] = useState('');
  const [filterSpecialty, setFilterSpecialty] = useState('');
  const [page, setPage] = useState(1);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState(null);

  const resetFilters = () => {
    setSearch('');
    setFilterSpecialty('');
    setPage(1);
  };

  // Фильтрация
  const filteredWorkers = useMemo(() => {
    return workers.filter(w => {
      const matchesSearch = 
        w.full_name.toLowerCase().includes(search.toLowerCase()) || 
        w.phone.includes(search);
      
      if (!matchesSearch) return false;
      if (filterSpecialty && w.specialty !== filterSpecialty) return false;

      return true;
    });
  }, [workers, search, filterSpecialty]);

  // Пагинация
  const totalPages = Math.ceil(filteredWorkers.length / PAGE_SIZE);
  const currentWorkers = filteredWorkers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="animate-fade-in pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Сотрудники и исполнители</h1>
          <p className="text-sm text-slate-500 mt-1">Управление рабочим персоналом и контроль качества</p>
        </div>
        <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setIsFormOpen(true)}>
          Добавить сотрудника
        </Button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-soft mb-6 flex flex-wrap gap-3 items-end">
        <div className="w-full sm:w-72">
          <Input 
            placeholder="Поиск по ФИО или телефону..." 
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        
        <div className="w-full sm:w-56">
          <Select 
            placeholder="Все специализации"
            value={filterSpecialty}
            onChange={(e) => { setFilterSpecialty(e.target.value); setPage(1); }}
            options={WORKER_SPECIALTIES.map(s => ({ value: s, label: s }))}
          />
        </div>

        <Button variant="ghost" onClick={resetFilters} icon={<RotateCcw className="w-4 h-4" />}>
          Сбросить
        </Button>
      </div>

      {currentWorkers.length > 0 ? (
        <div className="flex flex-col gap-4">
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
                return (
                  <TableRow key={worker.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                          <HardHat className="w-4 h-4" />
                        </div>
                        <span className="font-semibold text-slate-900">{worker.full_name}</span>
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
                      <Button variant="secondary" size="sm" onClick={() => setSelectedWorker(worker)}>
                        История работ
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <div className="flex flex-col sm:flex-row justify-between items-center bg-white px-4 py-3 border border-slate-200 rounded-xl shadow-soft">
            <span className="text-sm text-slate-500 mb-2 sm:mb-0">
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