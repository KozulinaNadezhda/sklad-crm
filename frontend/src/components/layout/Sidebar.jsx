import { NavLink } from 'react-router-dom';
import { Building2, Users, Gauge, Wrench, Home, ClipboardList, HardHat, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';
import { MANAGER_NAV, TENANT_NAV, WORKER_NAV } from '../../utils/constants';

export default function Sidebar({ mobileMenuOpen, setMobileMenuOpen }) {
  const { user } = useAuth();
  const { readings, requests } = useAppContext();

  const isManager = user?.role === 'manager';
  const isWorker = user?.role === 'worker';

  const pendingReadingsCount = readings.filter((r) => r.status === 'Ожидает проверки').length;
  const activeRequestsCount = requests.filter((r) => r.status === 'В работе').length;
  const myTasksCount = requests.filter(
    (r) => r.worker_id === user?.worker_id && r.status !== 'Выполнено'
  ).length;

  const getIcon = (to) => {
    if (to.includes('warehouses') || to.includes('my-warehouse')) return <Building2 className="w-5 h-5" />;
    if (to.includes('counterparties')) return <Users className="w-5 h-5" />;
    if (to.includes('meters')) return <Gauge className="w-5 h-5" />;
    if (to.includes('requests')) return <Wrench className="w-5 h-5" />;
    if (to.includes('workers')) return <HardHat className="w-5 h-5" />;
    if (to.includes('tasks')) return <ClipboardList className="w-5 h-5" />;
    return <Home className="w-5 h-5" />;
  };

  const getBadge = (to) => {
    if (isManager) {
      if (to.includes('meters') && pendingReadingsCount > 0) {
        return (
          <span className="ml-auto bg-indigo-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md min-w-[20px] text-center">
            {pendingReadingsCount}
          </span>
        );
      }
      if (to.includes('requests') && activeRequestsCount > 0) {
        return (
          <span className="ml-auto bg-orange-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md min-w-[20px] text-center">
            {activeRequestsCount}
          </span>
        );
      }
    }
    
    if (isWorker && to.includes('tasks') && myTasksCount > 0) {
      return (
        <span className="ml-auto bg-orange-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md min-w-[20px] text-center">
          {myTasksCount}
        </span>
      );
    }
    return null;
  };

  const navItems = isManager 
    ? [...MANAGER_NAV, { to: '/manager/workers', label: 'Сотрудники' }] 
    : (isWorker ? WORKER_NAV : TENANT_NAV);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Content */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col transition-transform duration-300
        md:static md:translate-x-0 md:sticky md:top-16 md:h-[calc(100vh-4rem)] shrink-0
        ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Mobile Close Button */}
        <div className="md:hidden flex items-center justify-between p-4 border-b border-slate-800 shrink-0">
          <span className="text-white font-bold text-lg flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-400" /> СкладCRM
          </span>
          <button onClick={() => setMobileMenuOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          <p className="px-3 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 mt-2 md:mt-4">
            {isManager ? 'Управление' : (isWorker ? 'Мои задачи' : 'Мой кабинет')}
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)} // Закрываем шторку при клике
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                  ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                {getIcon(item.to)}
                {item.label}
                {getBadge(item.to)}
              </NavLink>
            ))}
          </nav>
        </div>
        
        <div className="p-4 border-t border-slate-800 shrink-0">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs text-slate-400">Система работает</span>
          </div>
        </div>
      </aside>
    </>
  );
}