import { useMemo } from 'react';
import { Star, CheckCircle2, Clock } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { formatDate } from '../../utils/format';
import { REQUEST_STATUS } from '../../utils/constants';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';

export default function WorkerModal({ isOpen, onClose, worker }) {
  const { requests, premises, getWorkerStats } = useAppContext();

  const workerRequests = useMemo(() => {
    if (!worker) return [];
    return requests
      .filter(r => r.worker_id === worker.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [requests, worker]);

  if (!worker) return null;

  const stats = getWorkerStats(worker.id);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Карточка сотрудника" size="lg">
      <div className="space-y-6">
        {/* Шапка */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between bg-slate-50 p-4 sm:p-5 rounded-xl border border-slate-200 gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{worker.full_name}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-1.5">
              <Badge variant="primary">{worker.specialty}</Badge>
              <span className="text-sm text-slate-500">{worker.phone}</span>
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

        {/* Статистика */}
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

        {/* История работ */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">История заявок</h3>
          
          {workerRequests.length > 0 ? (
            <>
              {/* Desktop Table */}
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
                    {workerRequests.map(req => {
                      const p = premises.find(pr => pr.id === req.premises_id);
                      return (
                        <tr key={req.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900 truncate max-w-[150px]" title={req.title}>{req.title}</p>
                            <p className="text-xs text-slate-500">{req.category}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">Бокс {p?.number}</td>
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

              {/* Mobile Cards */}
              <div className="md:hidden flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                {workerRequests.map(req => {
                  const p = premises.find(pr => pr.id === req.premises_id);
                  return (
                    <div key={req.id} className="bg-white border border-slate-200 p-3 rounded-lg flex flex-col gap-2 text-sm shadow-sm">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-semibold text-slate-900 leading-tight break-words">{req.title}</span>
                        <Badge variant={req.status === REQUEST_STATUS.COMPLETED ? 'success' : 'warning'} className="text-[10px] shrink-0">
                          {req.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-500 flex justify-between">
                        <span>Бокс {p?.number}</span>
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
  );
}