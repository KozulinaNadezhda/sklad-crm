/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect } from 'react';
import { api, checkBackendHealth, getToken, setToken, clearToken } from '../api/client';

const AuthContext = createContext(null);

const MOCK_USERS = {
  manager: {
    id: 'u1',
    name: 'Петров Пётр Петрович',
    full_name: 'Петров Пётр Петрович',
    role: 'manager',
    phone: '+7 (999) 111-22-33',
    email: 'manager@skladcrm.ru',
    organization: 'ООО «УК СкладСервис»',
  },
  tenant: {
    id: 'u2',
    name: 'Волкова Мария Александровна',
    full_name: 'Волкова Мария Александровна',
    role: 'tenant',
    phone: '+7 (999) 123-45-67',
    email: 'volkova@alfalogistic.ru',
    organization: 'ООО «Альфа-Логистик»',
    tenant_id: 't1',
  },
  worker: {
    id: 'u3',
    name: 'Петров Алексей Сергеевич',
    full_name: 'Петров Алексей Сергеевич',
    role: 'worker',
    phone: '+7 (900) 111-22-33',
    email: 'petrov.worker@skladcrm.ru',
    organization: 'ООО «УК СкладСервис»',
    worker_id: 'w1',
    specialty: 'Сантехник',
  },
};

// Превращаем тестовые заглушки из БД в аккуратные ФИО без "(тест)"
function normalizeUser(rawUser) {
  if (!rawUser) return null;
  const rawName = (rawUser.full_name || rawUser.name || '').replace(/\s*\(тест\)/gi, '').trim();

  if (rawUser.role === 'manager' && (!rawName || rawName.toLowerCase() === 'управляющий')) {
    return {
      ...rawUser,
      name: 'Петров Пётр Петрович',
      full_name: 'Петров Пётр Петрович',
      phone: rawUser.phone || '+7 (999) 111-22-33',
      email: rawUser.email || 'manager@skladcrm.ru',
    };
  }

  if (rawUser.role === 'worker' && (!rawName || rawName.toLowerCase() === 'рабочий')) {
    return {
      ...rawUser,
      name: 'Волков Максим Андреевич',
      full_name: 'Волков Максим Андреевич',
      phone: rawUser.phone || '+7 (900) 000-00-00',
      email: rawUser.email || 'worker@skladcrm.ru',
    };
  }

  return {
    ...rawUser,
    name: rawName || rawUser.name,
    full_name: rawName || rawUser.full_name,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function initAuth() {
      const isOnline = await checkBackendHealth();
      setIsDemoMode(!isOnline);

      if (isOnline) {
        const token = getToken();
        if (token) {
          try {
            const userData = await api.get('/api/auth/me');
            setUser(normalizeUser(userData));
          } catch {
            clearToken();
          }
        }
      }
      setIsLoading(false);
    }
    initAuth();
  }, []);

  const login = async (username, password) => {
    if (isDemoMode) {
      const role = username.includes('manager') ? 'manager' : username.includes('worker') ? 'worker' : 'tenant';
      setUser(MOCK_USERS[role]);
      return true;
    }

    try {
      const data = await api.post('/api/auth/login', { username, password });
      setToken(data.access_token);
      setUser(normalizeUser(data.user));
      return true;
    } catch (error) {
      throw new Error(error.message || 'Неверный логин или пароль', { cause: error });
    }
  };

  const logout = () => {
    setUser(null);
    clearToken();
  };

  const switchRole = async (targetRole) => {
    if (user?.role === targetRole) return;

    if (isDemoMode) {
      setUser(MOCK_USERS[targetRole]);
      return;
    }

    let username, password;
    if (targetRole === 'manager') { username = 'manager'; password = 'manager123'; }
    else if (targetRole === 'worker') { username = 'worker'; password = 'worker123'; }
    else { username = 'tenant'; password = 'tenant123'; }

    try {
      const data = await api.post('/api/auth/login', { username, password });
      setToken(data.access_token);
      setUser(normalizeUser(data.user));
    } catch (error) {
      if (targetRole === 'tenant') {
        try {
          const dataFallback = await api.post('/api/auth/login', { username: 'tenant3', password: 'tenant123' });
          setToken(dataFallback.access_token);
          setUser(normalizeUser(dataFallback.user));
          return;
        } catch (fallbackError) {
          throw new Error('Не удалось войти под ролью Арендатор', { cause: fallbackError });
        }
      }
      throw new Error('Не удалось сменить роль', { cause: error });
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, switchRole, isDemoMode, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return context;
}