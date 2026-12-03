import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ allowedRole }) {
  const { user } = useAuth();

  // Если нет пользователя — на экран входа
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Если роль не совпадает — редирект в "родной" кабинет
  if (allowedRole && user.role !== allowedRole) {
    let fallbackPath = '/login';
    
    if (user.role === 'manager') fallbackPath = '/manager/warehouses';
    else if (user.role === 'tenant') fallbackPath = '/tenant/my-warehouse';
    else if (user.role === 'worker') fallbackPath = '/worker/tasks';

    return <Navigate to={fallbackPath} replace />;
  }

  return <Outlet />;
}