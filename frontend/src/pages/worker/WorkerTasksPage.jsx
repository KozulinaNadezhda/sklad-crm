import { useState, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  REQUEST_STATUS, URGENCY, URGENCY_LABELS,
} from '../../utils/constants';
import { Play, CheckCircle2, Upload, MapPin, Star, Image as ImageIcon } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Textarea from '../../components/ui/Textarea';
import Modal from '../../components/ui/Modal';
import ProtectedImage from '../../components/ui/ProtectedImage';

const ALLOWED_IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMG_EXT = /\.(jpe?g|png|webp)$/i;

function TaskCard({ request, premises, onTake, onSubmit }) {
  const [comment, setComment] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const toast = useToast();

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMG_TYPES.includes(file.type) && !ALLOWED_IMG_EXT.test(file.name)) {
      toast.error('Допустимы только изображения формата JPG, PNG или WEBP');
      e.target.value = '';
      setPhotoFile(null);
      return;
    }
    setPhotoFile(file);
  };

  const handleSubmit = async () => {
    if (!photoFile) {
      toast.error('Пожалуйста, прикрепите фото результата');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(request.id, { result_photo_url: photoFile, worker_comment: comment });
      toast.success('Результат отправлен на проверку управляющему');
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const locationTitle = premises
    ? `${premises.number} (${premises.building}), ${premises.complex}`
    : (request.premises_number || 'Складское помещение');

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-wrap gap-1.5 sm:gap-2">
          <Badge variant={
            request.urgency === URGENCY.EMERGENCY ? 'danger' :
            request.urgency === URGENCY.URGENT ? 'warning' : 'neutral'
          } className="text-[10px] sm:text-xs">
            {URGENCY_LABELS[request.urgency]}
          </Badge>
          <Badge variant="primary" className="text-[10px] sm:text-xs">{request.category}</Badge>
          <Badge variant={request.status === REQUEST_STATUS.CHECKING ? 'info' : 'warning'} className="text-[10px] sm:text-xs">
            {request.status}
          </Badge>
        </div>

        <div className="p-4 flex-1 space-y-3">
          <h3 className="font-semibold text-slate-900 leading-tight">{request.title}</h3>

          <div className="flex items-start gap-2 text-sm text-slate-600">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              <span className="font-medium text-slate-800">{locationTitle}</span>
              {premises?.address && (
                <>
                  <br />
                  <span className="text-xs text-slate-500">{premises.address}</span>
                </>
              )}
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
              <ImageIcon className="w-4 h-4" /> Фото «До» прикреплено
            </button>
          )}

          {request.status === REQUEST_STATUS.CHECKING && (
            <div className="bg-blue-50 border border-blue-200 text-blue-800 p-3 rounded-lg text-sm flex items-start gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-semibold">Отправлено на проверку</p>
                {request.worker_comment && <p className="mt-1 opacity-90">{request.worker_comment}</p>}
              </div>
            </div>
          )}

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

        <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-3">
          {request.status === REQUEST_STATUS.NEW && (
            <Button variant="primary" className="w-full" onClick={() => onTake(request.id)} icon={<Play className="w-4 h-4" />}>
              Взять в работу
            </Button>
          )}

          {request.status === REQUEST_STATUS.IN_PROGRESS && (
            <>
              <Textarea
                placeholder="Комментарий к работе (что сделали)..."
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />

              <div className="flex flex-col sm:flex-row gap-2">
                <label className="w-full sm:flex-1 cursor-pointer">
                  <div className={`flex items-center justify-center gap-2 border border-dashed rounded-lg p-2 text-sm transition-colors
                    ${photoFile ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-600'}`}>
                    {photoFile ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Upload className="w-4 h-4 shrink-0" />}
                    <span className="truncate">{photoFile ? photoFile.name : 'Загрузить фото * (JPG/PNG)'}</span>
                  </div>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleFile}
                  />
                </label>
              </div>

              <Button variant="success" className="w-full" onClick={handleSubmit} isLoading={isSubmitting}>
                ✓ Отправить на проверку
              </Button>
            </>
          )}
        </div>
      </div>

      <Modal isOpen={isPhotoModalOpen} onClose={() => setIsPhotoModalOpen(false)} title="Фото проблемы (До)">
        <ProtectedImage
          src={request.photo_url}
          alt="Фото проблемы"
          className="w-full h-64 object-contain rounded-lg"
        />
      </Modal>
    </>
  );
}

export default function WorkerTasksPage() {
  const { user } = useAuth();
  const { requests, premises, workerTakeRequest, workerSubmitResult, getWorkerStats } = useAppContext();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('active');
  const stats = getWorkerStats(user?.worker_id);

  const myRequests = useMemo(() => {
    return requests
      .filter((r) => String(r.worker_id) === String(user?.worker_id))
      .filter((r) => {
        if (activeTab === 'active') {
          return ['Новая', 'В работе', 'На проверке'].includes(r.status);
        }
        return r.status === 'Выполнено';
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [requests, user, activeTab]);

  const handleTake = async (id) => {
    try {
      await workerTakeRequest(id, user.worker_id);
      toast.success('Задача взята в работу');
    } catch {
      // Ошибка в контексте
    }
  };

  const handleSubmit = async (id, data) => {
    await workerSubmitResult(id, data);
  };

  return (
    <div className="animate-fade-in pb-10 max-w-4xl mx-auto">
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

      <div className="flex gap-2 mb-6 bg-slate-200/50 p-1 rounded-xl w-full max-w-sm">
        <button
          onClick={() => setActiveTab('active')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === 'active' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Активные
        </button>
        <button
          onClick={() => setActiveTab('archive')}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeTab === 'archive' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Архив
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {myRequests.map((req) => (
          <TaskCard
            key={req.id}
            request={req}
            premises={premises.find((p) => String(p.id) === String(req.premises_id))}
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