// src/api/client.js

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const TOKEN_KEY = 'skladcrm_token';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (token) => sessionStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY);

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }

  try {
    const res = await fetch(`${API_URL}${path}`, { ...options, headers });
    
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const message = errorData.detail || errorData.message || `Ошибка сервера (${res.status})`;
      
      if (res.status === 401) {
        clearToken();
        throw new Error('Сессия истекла или неверные данные для входа');
      }
      throw new Error(message);
    }

    if (res.status === 204) return null;
    return await res.json();
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      // eslint-disable-next-line preserve-caught-error
      throw new Error('Нет соединения с сервером. Проверьте, запущен ли бэкенд.');
    }
    throw error;
  }
}

export const api = {
  get: (path) => request(path, { method: 'GET' }),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),

  uploadFile: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/api/files', { method: 'POST', body: formData });
  },

  downloadBlob: async (path, filename) => {
    const token = getToken();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_URL}${path}`, { headers });
    if (!res.ok) throw new Error('Не удалось скачать файл');

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
};

/**
 * Скачивает файл с сервера, требующий авторизации, и возвращает Object URL
 */
export async function fetchFileObjectUrl(path) {
  const token = getToken();
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { headers });
  if (!res.ok) throw new Error('Ошибка загрузки файла');
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function checkBackendHealth() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    
    const res = await fetch(`${API_URL}/api/health`, { 
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    });
    
    clearTimeout(timeoutId);
    return res.ok;
  } catch {
    return false;
  }
}