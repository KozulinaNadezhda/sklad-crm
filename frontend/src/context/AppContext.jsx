/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useState, useEffect, useCallback } from 'react';
import {
  initialPremises, initialTenants, initialContracts, initialMeters,
  initialReadings, initialRequests, initialWorkers,
} from '../data/mockData';
import { ALL_COMPLEXES } from '../utils/constants';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { api } from '../api/client';

const AppContext = createContext(null);

const METER_UNITS = {
  'Электричество': 'кВт·ч',
  'Вода': 'м³',
  'Отопление': 'Гкал',
};

export function AppProvider({ children }) {
  const { user, isDemoMode } = useAuth();
  const toast = useToast();

  const [premises, setPremises] = useState(initialPremises);
  const [tenants, setTenants] = useState(initialTenants);
  const [contracts, setContracts] = useState(initialContracts);
  const [meters, setMeters] = useState(initialMeters);
  const [readings, setReadings] = useState(initialReadings);
  const [requests, setRequests] = useState(initialRequests);
  const [workers, setWorkers] = useState(initialWorkers);
  const [serverPnl, setServerPnl] = useState({ income: 0, expenses: 0, profit: 0 });

  const [activeComplex, setActiveComplex] = useState(ALL_COMPLEXES);
  const [isLoading, setIsLoading] = useState(false);

  // ЗАГРУЗКА ДАННЫХ (строго по ролям)
  useEffect(() => {
    if (isDemoMode || !user) return;

    let isMounted = true;
    const loadData = async () => {
      setIsLoading(true);
      try {
        if (user.role === 'manager') {
          const [premisesData, tenantsData, contractsData, workersData, metersData, readingsData, requestsData] = await Promise.all([
            api.get('/api/premises'),
            api.get('/api/tenants'),
            api.get('/api/contracts'),
            api.get('/api/workers'),
            api.get('/api/meters'),
            api.get('/api/readings'),
            api.get('/api/requests'),
          ]);
          if (!isMounted) return;
          setPremises(premisesData);
          setTenants(tenantsData);
          setContracts(contractsData);
          setWorkers(workersData);
          setMeters(metersData);
          setReadings(readingsData);
          setRequests(requestsData);
        } else if (user.role === 'tenant') {
          const [premisesData, contractsData, metersData, readingsData, requestsData] = await Promise.all([
            api.get('/api/premises'),
            api.get('/api/contracts'),
            api.get('/api/meters'),
            api.get('/api/readings'),
            api.get('/api/requests'),
          ]);
          if (!isMounted) return;
          setPremises(premisesData);
          setContracts(contractsData);
          setMeters(metersData);
          setReadings(readingsData);
          setRequests(requestsData);
        } else if (user.role === 'worker') {
          const requestsData = await api.get('/api/requests');
          if (!isMounted) return;
          setRequests(requestsData);
        }
      } catch (error) {
        if (isMounted) console.error('Ошибка загрузки данных:', error.message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    const timer = setTimeout(loadData, 0);
    return () => { isMounted = false; clearTimeout(timer); };
  }, [user, isDemoMode]);

  // P&L
  const refreshPnL = useCallback(async () => {
    if (isDemoMode || user?.role !== 'manager') return;
    try {
      const complexParam = activeComplex === ALL_COMPLEXES ? '' : `?complex=${encodeURIComponent(activeComplex)}`;
      const data = await api.get(`/api/finance/pnl${complexParam}`);
      setServerPnl(data);
    } catch (error) {
      console.error('Ошибка P&L:', error.message);
    }
  }, [activeComplex, isDemoMode, user]);

  useEffect(() => {
    const timer = setTimeout(() => { refreshPnL(); }, 0);
    return () => clearTimeout(timer);
  }, [refreshPnL]);

  const pnl = useMemo(() => {
    if (!isDemoMode) return serverPnl;
    const activePremisesIds = new Set(
      (activeComplex === ALL_COMPLEXES
        ? premises
        : premises.filter((p) => p.complex === activeComplex)
      ).map((p) => String(p.id))
    );
    const income = contracts
      .filter((c) => c.status === 'active' && activePremisesIds.has(String(c.premises_id)))
      .reduce((sum, c) => sum + Number(c.rate_rub_month), 0);
    const expenses = requests
      .filter((r) => r.repair_cost > 0 && r.status !== 'Отменена' && activePremisesIds.has(String(r.premises_id)))
      .reduce((sum, r) => sum + Number(r.repair_cost), 0);
    return { income, expenses, profit: income - expenses };
  }, [contracts, requests, premises, activeComplex, isDemoMode, serverPnl]);

  const resetData = () => {
    if (isDemoMode && window.confirm('Вы уверены, что хотите сбросить все данные до исходных?')) {
      setPremises(initialPremises);
      setTenants(initialTenants);
      setContracts(initialContracts);
      setMeters(initialMeters);
      setReadings(initialReadings);
      setRequests(initialRequests);
      setWorkers(initialWorkers);
    }
  };

  // === ПОМЕЩЕНИЯ ===
  const addWarehouse = async (warehouseData) => {
    if (isDemoMode) {
      const newId = `p${Date.now()}`;
      const newWarehouse = { ...warehouseData, id: newId, status: 'Свободен', contract: null };
      setPremises((prev) => [...prev, newWarehouse]);
      return newWarehouse;
    }
    try {
      const res = await api.post('/api/premises', warehouseData);
      setPremises((prev) => [...prev, res]);
      return res;
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const updateWarehouse = async (id, data) => {
    if (isDemoMode) {
      setPremises((prev) => prev.map((p) => (String(p.id) === String(id) ? { ...p, ...data } : p)));
      return;
    }
    try {
      const res = await api.patch(`/api/premises/${id}`, data);
      setPremises((prev) => prev.map((p) => (String(p.id) === String(id) ? res : p)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const addMeter = async (meterData) => {
    if (isDemoMode) {
      const newId = `m${Date.now()}`;
      const newMeter = {
        ...meterData,
        id: newId,
        unit: METER_UNITS[meterData.type] || '',
      };
      setMeters((prev) => [...prev, newMeter]);
      return newMeter;
    }
    try {
      const payload = { ...meterData, premises_id: Number(meterData.premises_id) };
      const res = await api.post('/api/meters', payload);
      setMeters((prev) => [...prev, res]);
      return res;
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  // === КОНТРАГЕНТЫ ===
  const addTenant = async (tenantData) => {
    if (isDemoMode) {
      const newId = `t${Date.now()}`;
      const newTenant = {
        ...tenantData,
        id: newId,
        reliability_status: 'Благонадежный / Рекомендован',
        debt_amount: 0,
        rental_history: [],
      };
      setTenants((prev) => [...prev, newTenant]);
      return newId;
    }
    try {
      const res = await api.post('/api/tenants', tenantData);
      setTenants((prev) => [...prev, res]);
      return res.id;
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const updateTenantStatus = async (id, newStatus) => {
    if (isDemoMode) {
      setTenants((prev) => prev.map((t) => (String(t.id) === String(id) ? { ...t, reliability_status: newStatus } : t)));
      return;
    }
    try {
      const res = await api.patch(`/api/tenants/${id}`, { reliability_status: newStatus });
      setTenants((prev) => prev.map((t) => (String(t.id) === String(id) ? res : t)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  // === ДОГОВОРЫ ===
  const createContract = async (contractData) => {
    if (isDemoMode) {
      const newId = `c${Date.now()}`;
      let generatedNumber = contractData.number;
      setContracts((prev) => {
        if (!generatedNumber) {
          generatedNumber = `Д-2026/${String(prev.length + 1).padStart(2, '0')}`;
        }
        const newContract = {
          ...contractData,
          id: newId,
          number: generatedNumber,
          status: contractData.status || 'draft',
          meeting_date: contractData.meeting_date || null,
          signed_scan_name: contractData.signed_scan_name || null,
        };
        return [...prev, newContract];
      });
      setPremises((prev) => prev.map((p) => (
        String(p.id) === String(contractData.premises_id) ? { ...p, contract: newId } : p
      )));
      return newId;
    }
    try {
      const payload = {
        ...contractData,
        premises_id: Number(contractData.premises_id),
        tenant_id: Number(contractData.tenant_id),
      };
      const res = await api.post('/api/contracts', payload);
      setContracts((prev) => [...prev, res]);
      setPremises((prev) => prev.map((p) => (
        String(p.id) === String(res.premises_id) ? { ...p, contract: res.id } : p
      )));
      return res.id;
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const scheduleMeeting = async (contractId, dateTime) => {
    if (isDemoMode) {
      setContracts((prev) => prev.map((c) => (
        String(c.id) === String(contractId) ? { ...c, status: 'signing_scheduled', meeting_date: dateTime } : c
      )));
      return;
    }
    try {
      const res = await api.post(`/api/contracts/${contractId}/schedule-meeting`, { meeting_date: dateTime });
      setContracts((prev) => prev.map((c) => (String(c.id) === String(contractId) ? res : c)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const uploadScan = async (contractId, file) => {
    if (isDemoMode) {
      setContracts((prev) => prev.map((c) => (
        String(c.id) === String(contractId) ? { ...c, signed_scan_name: file.name } : c
      )));
      return;
    }
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(`/api/contracts/${contractId}/scan`, formData);
      setContracts((prev) => prev.map((c) => (String(c.id) === String(contractId) ? res : c)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const activateContract = async (contractId, premisesId, tenantId, dateFrom) => {
    if (isDemoMode) {
      setContracts((prev) => prev.map((c) => (
        String(c.id) === String(contractId) ? { ...c, status: 'active' } : c
      )));
      setPremises((prev) => prev.map((p) => (
        String(p.id) === String(premisesId) ? { ...p, status: 'Занят', contract: contractId } : p
      )));
      setTenants((prev) => prev.map((t) => {
        if (String(t.id) === String(tenantId)) {
          const alreadyHasOpen = (t.rental_history || []).some(
            (h) => String(h.premises_id) === String(premisesId) && !h.date_to
          );
          if (alreadyHasOpen) return t;
          return {
            ...t,
            rental_history: [
              ...(t.rental_history || []),
              { premises_id: premisesId, date_from: dateFrom, date_to: null },
            ],
          };
        }
        return t;
      }));
      return;
    }
    try {
      const res = await api.post(`/api/contracts/${contractId}/activate`);
      setContracts((prev) => prev.map((c) => (String(c.id) === String(contractId) ? res : c)));
      setPremises((prev) => prev.map((p) => (
        String(p.id) === String(premisesId) ? { ...p, status: 'Занят', contract: contractId } : p
      )));
      refreshPnL();
      if (user?.role === 'manager') {
        const updatedTenants = await api.get('/api/tenants');
        setTenants(updatedTenants);
      }
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const terminateContract = async (contractId, premisesId, tenantId) => {
    if (isDemoMode) {
      setContracts((prev) => prev.map((c) => (
        String(c.id) === String(contractId) ? { ...c, status: 'terminated' } : c
      )));
      setPremises((prev) => prev.map((p) => (
        String(p.id) === String(premisesId) ? { ...p, status: 'Свободен', contract: null } : p
      )));
      setTenants((prev) => prev.map((t) => {
        if (String(t.id) === String(tenantId)) {
          const updatedHistory = (t.rental_history || []).map((h) => (
            String(h.premises_id) === String(premisesId) && !h.date_to
              ? { ...h, date_to: new Date().toISOString().split('T')[0] }
              : h
          ));
          return { ...t, rental_history: updatedHistory };
        }
        return t;
      }));
      return;
    }
    try {
      const res = await api.post(`/api/contracts/${contractId}/terminate`);
      setContracts((prev) => prev.map((c) => (String(c.id) === String(contractId) ? res : c)));
      setPremises((prev) => prev.map((p) => (
        String(p.id) === String(premisesId) ? { ...p, status: 'Свободен', contract: null } : p
      )));
      refreshPnL();
      if (user?.role === 'manager') {
        const updatedTenants = await api.get('/api/tenants');
        setTenants(updatedTenants);
      }
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const downloadContractPdf = async (contractId, filename) => {
    if (isDemoMode) {
      toast.success('Договор сформирован (Демо-режим)');
      return;
    }
    try {
      await api.downloadBlob(`/api/contracts/${contractId}/pdf`, filename);
    } catch (error) {
      toast.error('Не удалось скачать PDF: ' + error.message);
    }
  };

  const downloadSummaryReportPdf = async (complexName) => {
    if (isDemoMode) {
      toast.success('Отчет сформирован (Демо-режим)');
      return;
    }
    try {
      const complexParam = complexName === ALL_COMPLEXES ? '' : `?complex=${encodeURIComponent(complexName)}`;
      await api.downloadBlob(`/api/finance/report/pdf${complexParam}`, 'report.pdf');
    } catch (error) {
      toast.error('Не удалось скачать отчет: ' + error.message);
    }
  };

  // === СОТРУДНИКИ ===
  const addWorker = async (workerData) => {
    if (isDemoMode) {
      const newId = `w${Date.now()}`;
      setWorkers((prev) => [...prev, { ...workerData, id: newId, is_active: true }]);
      return newId;
    }
    try {
      const workerRes = await api.post('/api/workers', {
        full_name: workerData.full_name,
        specialty: workerData.specialty,
        phone: workerData.phone,
        is_active: true,
      });
      await api.post('/api/users', {
        username: workerData.login,
        password: workerData.password || '123456',
        role: 'worker',
        full_name: workerData.full_name,
        phone: workerData.phone,
        worker_id: Number(workerRes.id),
      });
      const updatedWorkers = await api.get('/api/workers');
      setWorkers(updatedWorkers);
      return workerRes.id;
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const toggleWorkerActive = async (workerId, isActive) => {
    if (isDemoMode) {
      setWorkers((prev) => prev.map((w) => (String(w.id) === String(workerId) ? { ...w, is_active: isActive } : w)));
      toast.success(isActive ? 'Сотрудник восстановлен' : 'Сотрудник отправлен в архив');
      return;
    }
    try {
      await api.patch(`/api/workers/${workerId}`, { is_active: isActive });
      setWorkers((prev) => prev.map((w) => (String(w.id) === String(workerId) ? { ...w, is_active: isActive } : w)));
      toast.success(isActive ? 'Сотрудник восстановлен' : 'Сотрудник отправлен в архив');
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const getWorkerStats = (workerId) => {
    const workerFromApi = workers.find(w => String(w.id) === String(workerId));
    if (!isDemoMode && workerFromApi) {
      return {
        inProgress: workerFromApi.in_progress || 0,
        completed: workerFromApi.completed || 0,
        avgRating: workerFromApi.avg_rating || 0,
      };
    }
    const workerRequests = requests.filter(r => String(r.worker_id) === String(workerId));
    const inProgress = workerRequests.filter(r => ['В работе', 'Новая', 'На проверке'].includes(r.status)).length;
    const completed = workerRequests.filter(r => r.status === 'Выполнено').length;
    const rated = workerRequests.filter(r => r.status === 'Выполнено' && r.quality_rating != null);
    const avgRating = rated.length > 0 ? rated.reduce((sum, r) => sum + Number(r.quality_rating), 0) / rated.length : 0;
    return { inProgress, completed, avgRating };
  };

  // === СЧЁТЧИКИ ===
  const addReading = async (readingData) => {
    if (isDemoMode) {
      const meterReadings = readings
        .filter((r) => String(r.meter_id) === String(readingData.meter_id))
        .sort((a, b) => new Date(b.date) - new Date(a.date));
      const lastAccepted = meterReadings.find((r) => r.status === 'Принято');
      const fallbackLast = meterReadings[0];
      const previous_value = lastAccepted
        ? Number(lastAccepted.current_value)
        : (fallbackLast ? Number(fallbackLast.previous_value) : 0);

      const meterObj = meters.find((m) => String(m.id) === String(readingData.meter_id));
      const activeContract = meterObj
        ? contracts.find((c) => String(c.premises_id) === String(meterObj.premises_id) && c.status === 'active')
        : null;

      const newId = `r${Date.now()}`;
      const newReading = {
        ...readingData,
        id: newId,
        current_value: Number(readingData.current_value),
        date: readingData.date || new Date().toISOString().split('T')[0],
        previous_value,
        tenant_id: user?.tenant_id || readingData.tenant_id || activeContract?.tenant_id || null,
        status: 'Ожидает проверки',
        rejection_reason: null,
        photo_url: readingData.photo_url instanceof File ? URL.createObjectURL(readingData.photo_url) : (readingData.photo_url || 'placeholder'),
      };
      setReadings((prev) => [newReading, ...prev]);
      return;
    }
    try {
      let photo_file_id = null;
      if (readingData.photo_url instanceof File) {
        const uploadRes = await api.uploadFile(readingData.photo_url);
        photo_file_id = uploadRes.id;
      }
      const payload = {
        meter_id: Number(readingData.meter_id),
        current_value: Number(readingData.current_value),
        date: readingData.date || new Date().toISOString().split('T')[0],
        photo_file_id,
      };
      const res = await api.post('/api/readings', payload);
      setReadings((prev) => [res, ...prev]);
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const acceptReading = async (id) => {
    if (isDemoMode) {
      setReadings((prev) => prev.map((r) => (String(r.id) === String(id) ? { ...r, status: 'Принято' } : r)));
      return;
    }
    try {
      const res = await api.post(`/api/readings/${id}/accept`);
      setReadings((prev) => prev.map((r) => (String(r.id) === String(id) ? res : r)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const rejectReading = async (id, reason) => {
    if (isDemoMode) {
      setReadings((prev) => prev.map((r) => (String(r.id) === String(id) ? { ...r, status: 'Отклонено', rejection_reason: reason } : r)));
      return;
    }
    try {
      const res = await api.post(`/api/readings/${id}/reject`, { reason });
      setReadings((prev) => prev.map((r) => (String(r.id) === String(id) ? res : r)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  // === ЗАЯВКИ ===
  const createRequest = async (requestData) => {
    if (isDemoMode) {
      const hasWorker = Boolean(requestData.worker_id);
      const newStatus = hasWorker ? 'В работе' : 'Новая';
      const photoVal = requestData.photo_url instanceof File
        ? URL.createObjectURL(requestData.photo_url)
        : (requestData.photo_url || null);

      const prem = premises.find((p) => String(p.id) === String(requestData.premises_id));
      const activeContract = contracts.find((c) => String(c.premises_id) === String(requestData.premises_id) && ['active', 'signing_scheduled'].includes(c.status));
      const tenant = activeContract ? tenants.find((t) => String(t.id) === String(activeContract.tenant_id)) : null;
      const authorName = requestData.created_by_name
        || (user?.role === 'tenant' ? (user?.full_name || user?.name) : (tenant?.contact_name || tenant?.name || user?.full_name || user?.name || 'Управляющий'));

      setRequests((prev) => {
        const maxNum = prev.reduce((max, r) => {
          const n = parseInt(String(r.id).replace(/\D/g, ''), 10);
          return Number.isFinite(n) && n < 100000 ? Math.max(max, n) : max;
        }, 0);
        const newId = `req${maxNum + 1}`;
        const newRequest = {
          ...requestData,
          id: newId,
          premises_number: prem?.number || null,
          status: newStatus,
          repair_cost: null,
          created_at: new Date().toISOString(),
          created_by_name: authorName,
          photo_url: photoVal,
          result_photo_url: null,
          worker_comment: null,
          quality_rating: null,
        };
        return [newRequest, ...prev];
      });
      return;
    }
    try {
      let photo_file_id = null;
      if (requestData.photo_url instanceof File) {
        const uploadRes = await api.uploadFile(requestData.photo_url);
        photo_file_id = uploadRes.id;
      }
      const payload = {
        premises_id: Number(requestData.premises_id),
        title: requestData.title,
        description: requestData.description,
        category: requestData.category,
        urgency: requestData.urgency,
        photo_file_id,
        worker_id: requestData.worker_id ? Number(requestData.worker_id) : null,
      };
      const res = await api.post('/api/requests', payload);
      setRequests((prev) => [res, ...prev]);
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const updateRequestCost = async (id, cost) => {
    if (isDemoMode) {
      setRequests((prev) => prev.map((r) => (String(r.id) === String(id) ? { ...r, repair_cost: Number(cost) } : r)));
      return;
    }
    try {
      const res = await api.patch(`/api/requests/${id}/cost`, { repair_cost: Number(cost) });
      setRequests((prev) => prev.map((r) => (String(r.id) === String(id) ? res : r)));
      refreshPnL();
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const completeRequest = async (id, cost) => {
    if (isDemoMode) {
      setRequests((prev) => prev.map((r) => (String(r.id) === String(id) ? { ...r, status: 'Выполнено', repair_cost: Number(cost) } : r)));
      return;
    }
    try {
      const res = await api.post(`/api/requests/${id}/complete`, { repair_cost: Number(cost) });
      setRequests((prev) => prev.map((r) => (String(r.id) === String(id) ? res : r)));
      refreshPnL();
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const cancelRequest = async (requestId) => {
    if (isDemoMode) {
      setRequests((prev) => prev.map((r) => (String(r.id) === String(requestId) ? { ...r, status: 'Отменена' } : r)));
      toast.success('Заявка отменена');
      return;
    }
    try {
      const res = await api.post(`/api/requests/${requestId}/cancel`);
      setRequests((prev) => prev.map((r) => (String(r.id) === String(requestId) ? res : r)));
      toast.success('Заявка отменена');
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const assignWorkerToRequest = async (requestId, workerId) => {
    if (isDemoMode) {
      setRequests((prev) => prev.map((r) => (
        String(r.id) === String(requestId) ? { ...r, worker_id: workerId, status: 'В работе' } : r
      )));
      return;
    }
    try {
      const res = await api.post(`/api/requests/${requestId}/assign`, { worker_id: Number(workerId) });
      setRequests((prev) => prev.map((r) => (String(r.id) === String(requestId) ? res : r)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const workerTakeRequest = async (requestId, workerId) => {
    if (isDemoMode) {
      setRequests((prev) => prev.map((r) => (
        String(r.id) === String(requestId) ? { ...r, worker_id: workerId, status: 'В работе' } : r
      )));
      return;
    }
    try {
      const res = await api.post(`/api/requests/${requestId}/take`);
      setRequests((prev) => prev.map((r) => (String(r.id) === String(requestId) ? res : r)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const workerSubmitResult = async (requestId, { result_photo_url, worker_comment }) => {
    if (isDemoMode) {
      const safePhoto = result_photo_url instanceof File
        ? URL.createObjectURL(result_photo_url)
        : (result_photo_url || 'placeholder');
      setRequests((prev) => prev.map((r) => (
        String(r.id) === String(requestId)
          ? { ...r, result_photo_url: safePhoto, worker_comment, status: 'На проверке' }
          : r
      )));
      return;
    }
    try {
      let result_photo_file_id = null;
      if (result_photo_url instanceof File) {
        const uploadRes = await api.uploadFile(result_photo_url);
        result_photo_file_id = uploadRes.id;
      } else if (typeof result_photo_url === 'string' && result_photo_url.startsWith('/api/files/')) {
        result_photo_file_id = Number(result_photo_url.split('/').pop());
      }
      const res = await api.post(`/api/requests/${requestId}/submit`, {
        result_photo_file_id,
        worker_comment,
      });
      setRequests((prev) => prev.map((r) => (String(r.id) === String(requestId) ? res : r)));
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const managerReviewRequest = async (requestId, { approved, quality_rating, repair_cost, manager_comment }) => {
    if (isDemoMode) {
      setRequests((prev) => prev.map((r) => {
        if (String(r.id) === String(requestId)) {
          if (approved) return { ...r, status: 'Выполнено', quality_rating, repair_cost: Number(repair_cost), manager_comment };
          return { ...r, status: 'В работе', manager_comment };
        }
        return r;
      }));
      return;
    }
    try {
      const res = await api.post(`/api/requests/${requestId}/review`, {
        approved,
        quality_rating: quality_rating ? Number(quality_rating) : null,
        repair_cost: repair_cost ? Number(repair_cost) : null,
        manager_comment,
      });
      setRequests((prev) => prev.map((r) => (String(r.id) === String(requestId) ? res : r)));
      if (approved) {
        refreshPnL();
        const updatedWorkers = await api.get('/api/workers');
        setWorkers(updatedWorkers);
      }
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  const value = {
    premises, tenants, contracts, meters, readings, requests, workers, pnl,
    activeComplex, setActiveComplex, isLoading,
    addWarehouse, updateWarehouse, addTenant, updateTenantStatus,
    createContract, scheduleMeeting, uploadScan, activateContract, terminateContract,
    downloadContractPdf, downloadSummaryReportPdf,
    addMeter, addReading, acceptReading, rejectReading,
    createRequest, updateRequestCost, completeRequest, cancelRequest,
    addWorker, toggleWorkerActive, assignWorkerToRequest, workerTakeRequest, workerSubmitResult, managerReviewRequest,
    getWorkerStats, resetData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext должен использоваться внутри AppProvider');
  return context;
}