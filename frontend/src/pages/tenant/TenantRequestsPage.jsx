import { useState, useMemo, useEffect, useRef } from 'react';
import { Send, AlertCircle, CheckCircle2, Upload, Star, HardHat, Info, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppContext } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/format';
import {
  URGENCY, URGENCY_LABELS, REQUEST_STATUS,
  REQUEST_CATEGORIES, SERVICE_PACKAGES,
} from '../../utils/constants';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import EmptyState from '../../components/ui/EmptyState';
import ProtectedImage from '../../components/ui/ProtectedImage';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';

const ALLOWED_IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMG_EXT = /\.(jpe?g|png|webp)$/i;

const URGENCY_VARIANTS = {
  [URGENCY.EMERGENCY]: 'danger',
  [URGENCY.URGENT]: 'warning',
  [URGENCY.PLANNED]: 'neutral',
};

const STATUS_VARIANTS = {
  [REQUEST_STATUS.NEW]: 'info',
  [REQUEST_STATUS.IN_PROGRESS]: 'warning',
  [REQUEST_STATUS.CHECKING]: 'primary',
  [REQUEST_STATUS.COMPLETED]: 'success',
  [REQUEST_STATUS.CANCELLED]: 'neutral',
};

export default function TenantRequestsPage() {
  const { user } = useAuth();
  const { contracts, premises, workers, requests, createRequest, cancelRequest } = useAppContext();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [formData, setFormData] = useState({
    premises_id: '',
    category: REQUEST_CATEGORIES[0],
    urgency: URGENCY.URGENT,
    title: '',
    description: '',
    photo_file: null,
  });

  const myPremises = useMemo(() => {
    if (!user?.tenant_id) return [];
    const myContracts = contracts.filter((c) => String(c.tenant_id) === String(user.tenant_id) && c.status === 'active');
    return myContracts.map((c) => {
      const p = premises.find((pr) => String(pr.id) === String(c.premises_id));
      return p ? { ...p, contract: c } : null;
    }).filter(Boolean);
  }, [contracts, premises, user]);

  const myRequests = useMemo(() => {
    const myPremisesIds = myPremises.map((p) => p.id);
    return requests
      .filter((r) => myPremisesIds.some((id) => String(id) === String(r.premises_id)))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [requests, myPremises]);

  useEffect(() => {
    if (myPremises.length > 0 && !formData.premises_id) {
      const timer = setTimeout(() => {
        setFormData((prev) => ({ ...prev, premises_id: myPremises[0].id }));
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [myPremises, formData.premises_id]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMG_TYPES.includes(file.type) && !ALLOWED_IMG_EXT.test(file.name)) {
      toast.error('Допустимы только изображения формата JPG, PNG или WEBP');
      e.target.value = '';
      setFormData({ ...formData, photo_file: null });
      return;
    }
    setFormData({ ...formData, photo_file: file });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.premises_id || !formData.title.trim() || !formData.description.trim()) {
      toast.error('Заполните все обязательные поля');
      return;
    }

    setIsSubmitting(true);
    try {
      await createRequest({
        ...formData,
        status: REQUEST_STATUS.NEW,
        created_by_name: user?.full_name || user?.name || 'Арендатор',
        photo_url: formData.photo_file,
      });

      toast.success('Заявка успешно отправлена');

      setFormData({
        premises_id: myPremises[0]?.id || '',
        category: REQUEST_CATEGORIES[0],
        urgency: URGENCY.URGENT,
        title: '',
        description: '',
        photo_file: null,
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      // Ошибка в контексте
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (requestId) => {
    if (!window.confirm('Отменить эту заявку? Отмена возможна только до назначения мастера.')) return;
    setCancellingId(requestId);
    try {
      await cancelRequest(requestId);
    } catch {
      // Ошибка в контексте
    } finally {
      setCancellingId(null);
    }
  };

  const getPremiseLabel = (p) => {
    if (!p?.number) return 'Бокс';
    return String(p.number).toLowerCase().includes('бокс') ? p.number : `Бокс ${p.number}`;
  };

  const selectedPremises = myPremises.find((p) => String(p.id) === String(formData.premises_id));
  const pkg = selectedPremises ? SERVICE_PACKAGES[selectedPremises.contract?.service_package] : null;

  let hintType = 'neutral';
  let hintText = 'Услуга не входит в базовую ставку и оценивается индивидуально';

  if (pkg) {
    if (pkg.id === 'service_360') {
      hintType = 'success';
      hintText = 'Входит в ваш пакет обслуживания (без доплаты)';
    } else if (pkg.id === 'comfort' && ['Ремонт и инженерия', 'Территория и снег'].includes(formData.category)) {
      hintType = 'success';
      hintText = 'Входит в ваш пакет обслуживания (без доплаты)';
    } else if (pkg.id === 'comfort') {
      hintType = 'neutral';
      hintText = 'Не входит в пакет «Технический комфорт» (согласовывается дополнительно)';
    }
  }

  if (myPremises.length === 0) {
    return (
      <div className="animate-fade-in pb-10">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-6">Ваши заявки на обслуживание</h1>
        <EmptyState
          title="Нет активных помещений"
          description="Создание заявок доступно только после активации договора аренды."
          icon={<AlertCircle className="w-6 h-6" />}
        />
      </div>
    );
  }

  return (
    <div className="animate-fade-in pb-10 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ваши заявки на обслуживание</h1>
        <p className="text-sm text-slate-500 mt-1">Сообщите о неисправности или закажите услугу, и мы отправим специалиста</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-soft sticky top-24">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Send className="w-5 h-5 text-indigo-500" /> Новая заявка
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Помещение *"
                  name="premises_id"
                  value={formData.premises_id}
                  onChange={handleChange}
                  required
                  options={myPremises.map((p) => ({ value: p.id, label: `${getPremiseLabel(p)} (${p.building})` }))}
                />

                <Select
                  label="Тип услуги *"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  options={REQUEST_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </div>

              <div className={`p-3 rounded-lg flex items-start gap-2 text-xs border
                ${hintType === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                {hintType === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Info className="w-4 h-4 shrink-0" />}
                <span>{hintText}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Срочность *"
                  name="urgency"
                  value={formData.urgency}
                  onChange={handleChange}
                  options={Object.values(URGENCY).map((u) => ({ value: u, label: URGENCY_LABELS[u] }))}
                />

                <Input
                  label="Тема *"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="Например: Течет кран"
                  required
                />
              </div>

              <Textarea
                label="Описание *"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Опишите детали..."
                rows={3}
                required
              />

              <div>
                <label className={`flex items-center justify-center gap-2 border-2 border-dashed rounded-lg p-3 text-sm transition-colors cursor-pointer
                  ${formData.photo_file ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-300 hover:bg-slate-50 text-slate-500'}`}>
                  {formData.photo_file ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Upload className="w-4 h-4 shrink-0" />}
                  <span className="truncate">{formData.photo_file ? formData.photo_file.name : 'Прикрепить фото (JPG/PNG)'}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>
              </div>

              <Button type="submit" variant="primary" className="w-full" isLoading={isSubmitting}>
                Отправить заявку
              </Button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">История обращений</h2>
          {myRequests.length > 0 ? (
            <>
              <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden bg-white shadow-soft">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Заявка</TableHead>
                      <TableHead>Помещение</TableHead>
                      <TableHead>Услуга / Срочность</TableHead>
                      <TableHead>Мастер</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead className="text-right">Действие</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myRequests.map((req) => {
                      const p = premises.find((pr) => String(pr.id) === String(req.premises_id));
                      const worker = workers.find((w) => String(w.id) === String(req.worker_id));

                      return (
                        <TableRow key={req.id} className={req.status === REQUEST_STATUS.CANCELLED ? 'opacity-60' : ''}>
                          <TableCell>
                            <div className="font-semibold text-slate-900">{req.title}</div>
                            <div className="text-xs text-slate-500">{req.id} · {formatDate(req.created_at)}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium text-slate-700">{getPremiseLabel(p)}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="primary" className="mb-1 text-[10px] px-1.5 py-0">{req.category || '—'}</Badge>
                            <br />
                            <Badge variant={URGENCY_VARIANTS[req.urgency] || 'neutral'}>
                              {req.urgency}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {worker ? (
                              <div className="flex items-center gap-1.5 text-xs text-slate-700">
                                <HardHat className="w-3.5 h-3.5 text-slate-400" />
                                {worker.full_name.split(' ')[0]} {worker.full_name.split(' ')[1]?.[0]}.
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Ожидает</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1 items-start">
                              <Badge variant={STATUS_VARIANTS[req.status] || 'neutral'}>
                                {req.status}
                              </Badge>
                              {req.status === REQUEST_STATUS.COMPLETED && req.quality_rating && (
                                <span className="flex items-center gap-0.5 text-xs font-bold text-amber-500">
                                  <Star className="w-3 h-3 fill-amber-500" /> {req.quality_rating}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            {req.status === REQUEST_STATUS.NEW ? (
                              <Button
                                variant="danger"
                                size="sm"
                                icon={<XCircle className="w-3.5 h-3.5" />}
                                onClick={() => handleCancel(req.id)}
                                isLoading={cancellingId === req.id}
                              >
                                Отменить
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="md:hidden flex flex-col gap-3">
                {myRequests.map((req) => {
                  const p = premises.find((pr) => String(pr.id) === String(req.premises_id));
                  const worker = workers.find((w) => String(w.id) === String(req.worker_id));

                  return (
                    <div key={req.id} className={`bg-white border border-slate-200 p-4 rounded-xl shadow-soft flex flex-col gap-3 ${req.status === REQUEST_STATUS.CANCELLED ? 'opacity-60' : ''}`}>
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-900 leading-tight">{req.title}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">{req.id} · {formatDate(req.created_at)}</p>
                        </div>
                        <Badge variant={STATUS_VARIANTS[req.status] || 'neutral'} className="text-[10px] shrink-0">
                          {req.status}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="primary" className="text-[10px] px-1.5 py-0">{req.category || '—'}</Badge>
                        <Badge variant={URGENCY_VARIANTS[req.urgency] || 'neutral'} className="text-[10px] px-1.5 py-0">{req.urgency}</Badge>
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex justify-between items-center text-sm">
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase block">Помещение</span>
                          <span className="font-medium text-slate-700">{getPremiseLabel(p)}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 uppercase block">Мастер</span>
                          <span className="font-medium text-slate-700 truncate">
                            {worker ? `${worker.full_name.split(' ')[0]} ${worker.full_name.split(' ')[1]?.[0]}.` : 'Ожидает'}
                          </span>
                        </div>
                      </div>

                      {req.result_photo_url && (
                        <div className="mt-2">
                          <span className="text-[10px] text-slate-400 uppercase block mb-1">Фото после ремонта</span>
                          <ProtectedImage
                            src={req.result_photo_url}
                            alt="После"
                            className="w-full h-32 object-cover rounded-lg border border-slate-200"
                          />
                        </div>
                      )}

                      {req.status === REQUEST_STATUS.COMPLETED && req.quality_rating && (
                        <div className="flex items-center gap-1 text-sm font-bold text-amber-500 mt-1">
                          Оценка: <Star className="w-4 h-4 fill-amber-500" /> {req.quality_rating} / 5
                        </div>
                      )}

                      {req.status === REQUEST_STATUS.NEW && (
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<XCircle className="w-4 h-4" />}
                          onClick={() => handleCancel(req.id)}
                          isLoading={cancellingId === req.id}
                          className="w-full"
                        >
                          Отменить заявку
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center text-slate-500">
              У вас пока нет обращений
            </div>
          )}
        </div>
      </div>
    </div>
  );
}