import { useState, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { 
  REQUEST_STATUS, URGENCY, URGENCY_LABELS
} from '../../utils/constants';
import { Play, CheckCircle2, Upload, MapPin, Star, Image as ImageIcon } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Textarea from '../../components/ui/Textarea';
import Modal from '../../components/ui/Modal';

// ============================================================================
// КОМПОНЕНТ КАРТОЧКИ ЗАДАЧИ
// ============================================================================
function TaskCard({ request, premises, onTake, onSubmit }) {
  const [comment, setComment] = useState('');
  const [photo, setPhoto] = useState('');
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (file) setPhoto(URL.createObjectURL(file));
  };

  const handleTestPhoto = () => {
    setPhoto('placeholder_after');
  };

  const handleSubmit = () => {
    if (!photo) {
      alert('Пожалуйста, прикрепите фото результата');
      return;
    }
    onSubmit(request.id, { result_photo_url: photo, worker_comment: comment });
  };

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden flex flex-col">
        {/* Верхние бейджи */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-wrap gap-2">
          <Badge variant={
            request.urgency === URGENCY.EMERGENCY ? 'danger' : 
            request.urgency === URGENCY.URGENT ? 'warning' : 'neutral'
          }>
            {URGENCY_LABELS[request.urgency]}
          </Badge>
          <Badge variant="primary">{request.category}</Badge>
          <Badge variant={request.status === REQUEST_STATUS.CHECKING ? 'info' : 'warning'}>
            {request.status}
          </Badge>
        </div>

        {/* Тело */}
        <div className="p-4 flex-1 space-y-3">
          <h3 className="font-semibold text-slate-900 leading-tight">{request.title}</h3>
          
          <div className="flex items-start gap-2 text-sm text-slate-600">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              <span className="font-medium text-slate-800">{premises?.number}</span> ({premises?.building}), {premises?.complex}
              <br/>
              <span className="text-xs text-slate-500">{premises?.address}</span>
            </span>
          </div>

          <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100">
            {request.description}
          </p>

          {request.photo_url && (
            <button 
              onClick={() => setIsPhotoModalOpen(true)}
              className="flex items-center gap-2 text-xs text-indigo-600 font-medium hover:text-indigo-800 transition-colors"
            >
              <ImageIcon className="w-4 h-4" /> Фото "До" прикреплено
            </button>
          )}

          {/* Если На проверке */}
          {request.status === REQUEST_STATUS.CHECKING && (
            <div className="bg-blue-50 border border-blue-200 text-blue-800 p-3 rounded-lg text-sm flex items-start gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-semibold">Отправлено на проверку</p>
                {request.worker_comment && <p className="mt-1 opacity-90">{request.worker_comment}</p>}
              </div>
            </div>
          )}

          {/* Если Выполнено (Архив) */}
          {request.status === REQUEST_STATUS.COMPLETED && (
            <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-sm space-y-2">
              <div className="flex items-center gap-1 text-amber-500 font-bold">
                {request.quality_rating ? (
                  <>
                    <Star className="w-4 h-4 fill-amber-500" /> {request.quality_rating} / 5
                  </>
                ) : 'Без оценки'}
              </div>
              {request.manager_comment && (
                <p className="text-slate-600 italic">"{request.manager_comment}"</p>
              )}
            </div>
          )}
        </div>

        {/* Действия */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-3">
          {request.status === 'Новая' && (
            <Button variant="primary" className="w-full" onClick={() => onTake(request.id)} icon={<Play className="w-4 h-4" />}>
              Взять в работу
            </Button>
          )}

          {request.status === 'В работе' && (
            <>
              <Textarea 
                placeholder="Комментарий к работе (что сделали)..." 
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              
              <div className="flex gap-2">
                <label className="flex-1 cursor-pointer">
                  <div className={`flex items-center justify-center gap-2 border border-dashed rounded-lg p-2 text-sm transition-colors
                    ${photo ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-600'}`}>
                    {photo ? <CheckCircle2 className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                    {photo ? 'Фото есть' : 'Загрузить фото'}
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
                </label>
                <Button variant="secondary" onClick={handleTestPhoto} title="Для демо">
                  Тест
                </Button>
              </div>

              <Button variant="success" className="w-full" onClick={handleSubmit}>
                ✓ Отправить на проверку
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Модалка просмотра фото "До" */}
      <Modal isOpen={isPhotoModalOpen} onClose={() => setIsPhotoModalOpen(false)} title="Фото проблемы (До)">
        <div className="w-full h-64 bg-slate-100 rounded-lg flex items-center justify-center overflow-hidden">
          {request.photo_url === 'placeholder' ? (
            <div className="flex flex-col items-center text-slate-400">
              <ImageIcon className="w-12 h-12 mb-2" />
              <span>Демонстрационное фото</span>
            </div>
          ) : (
            <img src={request.photo_url} alt="Фото проблемы" className="w-full h-full object-cover" />
          )}
        </div>
      </Modal>
    </>
  );
}

// ============================================================================
// ГЛАВНАЯ СТРАНИЦА
// ============================================================================
export default function WorkerTasksPage() {
  const { user } = useAuth();
  const { requests, premises, workerTakeRequest, workerSubmitResult, getWorkerStats } = useAppContext();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'archive'

  const stats = getWorkerStats(user?.worker_id);

  // Считаем все незавершенные задачи для бейджа вкладки
  const activeCount = requests.filter(r => 
    r.worker_id === user?.worker_id && 
    ['Новая', 'В работе', 'На проверке'].includes(r.status)
  ).length;

  // Фильтрация задач для отображения
  const myRequests = useMemo(() => {
    return requests
      .filter(r => r.worker_id === user?.worker_id)
      .filter(r => {
        if (activeTab === 'active') {
          return ['Новая', 'В работе', 'На проверке'].includes(r.status);
        } else {
          return r.status === 'Выполнено';
        }
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [requests, user, activeTab]);

  const handleTake = (id) => {
    workerTakeRequest(id, user.worker_id);
    toast.success('Задача взята в работу');
  };

  const handleSubmit = (id, data) => {
    workerSubmitResult(id, data);
    toast.success('Результат отправлен на проверку управляющему');
  };

  return (
    <div className="animate-fade-in pb-10 max-w-4xl mx-auto">
      {/* Приветствие и статистика */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Привет, {user?.name?.split(' ')[1] || user?.name}!
        </h1>
        <div className="flex items-center gap-4 mt-2">
          <p className="text-sm text-slate-500">Ваши задачи на сегодня</p>
          <div className="flex items-center gap-1 text-sm font-bold text-amber-500 bg-amber-50 px-2 py-0.5 rounded-md">
            <Star className="w-4 h-4 fill-amber-500" /> 
            {stats.avgRating > 0 ? stats.avgRating.toFixed(1) : '—'}
          </div>
        </div>
      </div>

      {/* Табы */}
      <div className="flex gap-2 mb-6 bg-slate-200/50 p-1 rounded-xl w-full max-w-sm">
        <button
          onClick={() => setActiveTab('active')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === 'active' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Активные ({activeCount})
        </button>
        <button
          onClick={() => setActiveTab('archive')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === 'archive' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Архив ({stats.completed})
        </button>
      </div>

      {/* Сетка карточек */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {myRequests.map(req => (
          <TaskCard 
            key={req.id} 
            request={req} 
            premises={premises.find(p => p.id === req.premises_id)} 
            onTake={handleTake}
            onSubmit={handleSubmit}
          />
        ))}
      </div>

      {myRequests.length === 0 && (
        <div className="text-center py-20 bg-white border border-slate-200 rounded-xl border-dashed">
          <CheckCircle2 className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900">Задач нет</h3>
          <p className="text-slate-500 mt-1">В этой вкладке пока пусто</p>
        </div>
      )}
    </div>
  );
}