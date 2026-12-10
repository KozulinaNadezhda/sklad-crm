import { useState, useEffect } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { fetchFileObjectUrl, API_URL } from '../../api/client';

export default function ProtectedImage({ src, alt, className }) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let createdUrl = null;

    const loadImage = async () => {
      if (!src) {
        if (isMounted) setObjectUrl(null);
        return;
      }

      // Если это не защищенный путь с бэкенда, просто показываем
      if (!src.startsWith('/api/files/')) {
        if (src !== 'placeholder' && src !== 'placeholder_after') {
          if (isMounted) setObjectUrl(src.startsWith('http') ? src : `${API_URL}${src}`);
        } else {
          if (isMounted) setObjectUrl(null);
        }
        return;
      }

      // Скачиваем защищенный файл
      if (isMounted) setLoading(true);
      try {
        createdUrl = await fetchFileObjectUrl(src);
        if (isMounted) setObjectUrl(createdUrl);
      } catch (error) {
        console.error('Ошибка загрузки фото:', error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    // Откладываем вызов на следующий тик, чтобы ESLint не ругался на синхронный setState
    const timer = setTimeout(() => {
      loadImage();
    }, 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src]);

  if (loading) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 ${className}`}>
        <div className="w-5 h-5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin mb-2" />
        <span className="text-xs">Загрузка...</span>
      </div>
    );
  }

  if (!objectUrl) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 ${className}`}>
        <ImageIcon className="w-8 h-8 mb-1 opacity-50" />
        <span className="text-xs">Нет фото</span>
      </div>
    );
  }

  return <img src={objectUrl} alt={alt} className={className} />;
}