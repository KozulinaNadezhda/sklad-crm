import { Link, useNavigate } from 'react-router-dom';
import { LogOut, User, ChevronDown, Box, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';
import { COMPLEXES, ROLE_LABEL } from '../../utils/constants';

const ROLES = [
  { id: 'manager', label: 'Управляющий', path: '/manager/warehouses' },
  { id: 'tenant', label: 'Арендатор', path: '/tenant/my-warehouse' },
  { id: 'worker', label: 'Рабочий', path: '/worker/tasks' },
];

export default function Header({ setMobileMenuOpen }) {
  const { user, logout, switchRole } = useAuth();
  const { activeComplex, setActiveComplex } = useAppContext();
  const navigate = useNavigate();

  const handleRoleChange = (targetRole, path) => {
    if (user.role === targetRole) return;
    switchRole(targetRole);
    navigate(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const subtitle = user?.role === 'worker' 
    ? user.specialty || 'Рабочий' 
    : ROLE_LABEL[user?.role];

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-3 sm:px-6 sticky top-0 z-40">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        {/* Бургер для мобильных */}
        <button 
          className="md:hidden p-1.5 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg transition shrink-0"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu className="w-6 h-6" />
        </button>

        <Link to="/" className="flex items-center gap-2 text-indigo-600 shrink-0">
          <Box className="w-6 h-6 shrink-0" />
          <span className="text-lg font-bold tracking-tight text-slate-900 hidden lg:block">СкладCRM</span>
        </Link>

        {/* Селектор комплекса для управляющего */}
        {user?.role === 'manager' && (
          <div className="relative block ml-1 sm:ml-2">
            <select
              value={activeComplex}
              onChange={(e) => setActiveComplex(e.target.value)}
              className="appearance-none bg-slate-50 border border-slate-200 text-xs sm:text-sm font-medium text-slate-700 rounded-lg pl-2.5 pr-7 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer max-w-[110px] sm:max-w-[160px] truncate"
            >
              {COMPLEXES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {/* Мобильный селектор ролей */}
        <div className="md:hidden flex items-center">
          <select
            value={user?.role}
            onChange={(e) => {
              const roleObj = ROLES.find(r => r.id === e.target.value);
              if (roleObj) handleRoleChange(roleObj.id, roleObj.path);
            }}
            className="bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg py-1.5 px-2 focus:outline-none max-w-[100px]"
          >
            {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>

        {/* Десктопный переключатель ролей */}
        <div className="hidden md:flex items-center bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200">
          {ROLES.map((r) => (
            <button
              key={r.id}
              onClick={() => handleRoleChange(r.id, r.path)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                user?.role === r.id
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="h-6 w-px bg-slate-200 hidden md:block" />

        <Link 
          to="/profile" 
          className="flex items-center gap-2 hover:bg-slate-50 p-1 rounded-lg transition-colors group shrink-0"
        >
          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold text-sm shrink-0">
            {user?.name?.charAt(0) || <User className="w-4 h-4" />}
          </div>
          <div className="hidden lg:flex flex-col text-left">
            <span className="text-sm font-medium text-slate-900 group-hover:text-indigo-600 transition-colors truncate max-w-[150px]">
              {user?.name}
            </span>
            <span className="text-xs text-slate-500 truncate max-w-[150px]">
              {subtitle}
            </span>
          </div>
        </Link>

        <button
          onClick={handleLogout}
          className="p-1.5 sm:p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition shrink-0"
          title="Выйти"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
}