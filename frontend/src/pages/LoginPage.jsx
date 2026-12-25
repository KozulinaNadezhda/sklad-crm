import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ShieldCheck, UserCircle, Wrench, Server, ServerOff, Loader2, KeyRound, Phone, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';

export default function LoginPage() {
  const { login, isDemoMode, isLoading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);

  const handleDemoLogin = async (role) => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      let username, pass;
      if (role === 'manager') { username = 'manager'; pass = 'manager123'; }
      else if (role === 'tenant') { username = 'tenant'; pass = 'tenant123'; }
      else { username = 'worker'; pass = 'worker123'; }

      await login(username, pass);

      if (role === 'manager') navigate('/manager/warehouses');
      else if (role === 'tenant') navigate('/tenant/my-warehouse');
      else navigate('/worker/tasks');
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await login(loginValue, password);
      navigate('/');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-4" />
        <p className="text-slate-500">Подключение к серверу...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
            <Building2 className="w-7 h-7 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-slate-900">
          Вход в СкладCRM
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          B2B-платформа для управления складскими помещениями
        </p>

        <div className="mt-4 flex justify-center">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${isDemoMode ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-700'}`}>
            {isDemoMode ? <ServerOff className="w-3.5 h-3.5" /> : <Server className="w-3.5 h-3.5" />}
            {isDemoMode ? 'Автономный демо-режим' : 'Подключено к серверу'}
          </span>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-card border border-slate-200 rounded-2xl sm:px-10">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <Input
              label="Логин или телефон"
              placeholder="Введите телефон или логин"
              value={loginValue}
              onChange={(e) => setLoginValue(e.target.value)}
              error={errorMsg ? ' ' : undefined}
              required
            />

            <Input
              label="Пароль"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  type="checkbox"
                  className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-slate-300 rounded"
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-slate-700">
                  Запомнить меня
                </label>
              </div>
              <div className="text-sm">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  className="font-medium text-indigo-600 hover:text-indigo-500 transition-colors"
                >
                  Забыли пароль?
                </button>
              </div>
            </div>

            <Button type="submit" variant="primary" className="w-full justify-center" isLoading={isSubmitting}>
              Войти
            </Button>
          </form>

          <div className="mt-8">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-slate-500">Быстрый демо-доступ</span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleDemoLogin('manager')}
                disabled={isSubmitting}
                icon={<ShieldCheck className="w-4 h-4 text-indigo-600" />}
                className="justify-center px-2"
              >
                Управляющий
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleDemoLogin('tenant')}
                disabled={isSubmitting}
                icon={<UserCircle className="w-4 h-4 text-emerald-600" />}
                className="justify-center px-2"
              >
                Арендатор
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleDemoLogin('worker')}
                disabled={isSubmitting}
                icon={<Wrench className="w-4 h-4 text-orange-500" />}
                className="justify-center px-2"
              >
                Рабочий
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        title="Восстановление доступа"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-sm text-indigo-900">
            <KeyRound className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <p>
              В закрытой корпоративной системе «СкладCRM» сброс пароля выполняется администратором (управляющим складом) для защиты коммерческих данных.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Контакты управляющей компании:</p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-slate-400" /> +7 (999) 111-22-33
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-slate-400" /> manager@skladcrm.ru
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="primary" onClick={() => setIsForgotModalOpen(false)} className="w-full sm:w-auto">
              Понятно
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}