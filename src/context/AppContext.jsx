import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { estimateWorkload, validateWorkload } from '../../shared/engine.js';
import { DEFAULT_WORKLOAD } from '../../shared/rateCard.js';
import { api, getApiBase, setApiBase } from '../lib/api.js';

const AppContext = createContext(null);
const STORAGE_KEY = 'cloudwise:workload:v1';

function readInitialWorkload() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WORKLOAD };
    const check = validateWorkload(JSON.parse(raw));
    return check.ok ? check.value : { ...DEFAULT_WORKLOAD };
  } catch {
    return { ...DEFAULT_WORKLOAD };
  }
}

function localEstimate(workload) {
  try {
    return estimateWorkload(workload);
  } catch {
    return estimateWorkload(DEFAULT_WORKLOAD);
  }
}

export function AppProvider({ children }) {
  const [workload, setWorkload] = useState(readInitialWorkload);
  const [estimate, setEstimate] = useState(() => localEstimate(readInitialWorkload()));
  const [estimating, setEstimating] = useState(false);
  const [engineSource, setEngineSource] = useState('local');
  const [apiStatus, setApiStatus] = useState('checking');
  const [health, setHealth] = useState(null);
  const [scenarios, setScenarios] = useState([]);
  const [scenariosLoading, setScenariosLoading] = useState(false);
  const [scenariosError, setScenariosError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [toasts, setToasts] = useState([]);
  const toastTimers = useRef(new Map());
  const firstLoad = useRef(true);

  const addToast = useCallback((message, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((previous) => [...previous.slice(-2), { id, message, tone }]);
    const timer = window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
      toastTimers.current.delete(id);
    }, 4200);
    toastTimers.current.set(id, timer);
  }, []);

  const dismissToast = useCallback((id) => {
    const timer = toastTimers.current.get(id);
    if (timer) window.clearTimeout(timer);
    toastTimers.current.delete(id);
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  useEffect(
    () => () => {
      toastTimers.current.forEach((timer) => window.clearTimeout(timer));
      toastTimers.current.clear();
    },
    [],
  );

  /* Keep a draft in localStorage and ask the backend rule engine for the same answer. */
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workload));
    } catch {
      // Private mode can block localStorage. The app still works.
    }

    const fallback = localEstimate(workload);
    setEstimate(fallback);
    setEngineSource('local');
    setEstimating(true);

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const fresh = await api.estimate(workload, controller.signal);
        if (!controller.signal.aborted) {
          setEstimate(fresh);
          setEngineSource('server');
          setApiStatus('online');
        }
      } catch (error) {
        if (error.name !== 'AbortError') {
          setApiStatus('offline');
          setEngineSource('local');
        }
      } finally {
        if (!controller.signal.aborted) setEstimating(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [workload]);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await api.health();
      setHealth(data);
      setApiStatus('online');
      return data;
    } catch {
      setApiStatus('offline');
      return null;
    }
  }, []);

  // When the frontend and API are on different hosts (for example Vercel + Render),
  // a missing VITE_API_URL makes /api/* return 404 on the frontend host. Ask once for
  // the backend URL, store it in localStorage, and retry the request.
  const ensureApiBase = useCallback(async () => {
    if (getApiBase()) return true;
    const entered = window.prompt(
      'Enter the CloudWise backend URL (for example https://cloudwise-api.onrender.com). Leave empty to use this site only.',
    );
    if (!entered) return false;
    setApiBase(entered.trim());
    return true;
  }, []);

  const refreshScenarios = useCallback(async () => {
    setScenariosLoading(true);
    setScenariosError(null);
    try {
      let data;
      try {
        data = await api.listScenarios();
      } catch (error) {
        if (error?.status === 404 && (await ensureApiBase())) data = await api.listScenarios();
        else throw error;
      }
      setScenarios(data.scenarios || []);
      if (data.storage) {
        setHealth((previous) => (previous ? { ...previous, database: data.storage } : previous));
      }
      setApiStatus('online');
      return data.scenarios || [];
    } catch (error) {
      setScenariosError(error.message || 'Could not load saved scenarios.');
      return null;
    } finally {
      setScenariosLoading(false);
    }
  }, [ensureApiBase]);

  useEffect(() => {
    refreshHealth();
    refreshScenarios();
    firstLoad.current = false;
  }, [refreshHealth, refreshScenarios]);

  const updateWorkload = useCallback((patch) => {
    setWorkload((previous) => ({ ...previous, ...patch }));
  }, []);

  const resetWorkload = useCallback(() => {
    setWorkload({ ...DEFAULT_WORKLOAD });
  }, []);

  const applyWorkload = useCallback((next) => {
    const check = validateWorkload(next);
    if (check.ok) {
      setWorkload(check.value);
      return true;
    }
    return false;
  }, []);

  const saveScenario = useCallback(
    async (nameOverride) => {
      setSaving(true);
      try {
        const payload = { ...workload, ...(nameOverride ? { name: nameOverride } : {}) };
        let data;
        try {
          data = await api.saveScenario(payload);
        } catch (error) {
          if (error?.status === 404 && !(await ensureApiBase())) throw error;
          if (error?.status === 404) data = await api.saveScenario(payload);
          else throw error;
        }
        const saved = data.scenario;
        setScenarios((previous) => [saved, ...previous.filter((item) => item.id !== saved.id)]);
        setApiStatus('online');
        addToast(`Saved “${saved.name}” to your scenario library.`, 'success');
        refreshHealth();
        return saved;
      } catch (error) {
        addToast(error.message || 'Could not save the scenario.', 'error');
        return null;
      } finally {
        setSaving(false);
      }
    },
    [workload, addToast, refreshHealth, ensureApiBase],
  );

  const deleteScenario = useCallback(
    async (id, adminKey) => {
      try {
        await api.deleteScenario(id, adminKey);
        setScenarios((previous) => previous.filter((item) => item.id !== id));
        setCompareIds((previous) => previous.filter((item) => item !== id));
        addToast('Scenario deleted.', 'success');
        return true;
      } catch (error) {
        addToast(error.message || 'Could not delete the scenario.', 'error');
        return false;
      }
    },
    [addToast],
  );

  const seedDemoScenarios = useCallback(async () => {
    setSeeding(true);
    const demos = [
      {
        name: 'Campus ERP · Core',
        users: 1200,
        peakRps: 320,
        storageGB: 500,
        dataOutGB: 350,
        osControl: true,
        campusData: true,
        trafficPattern: 'business',
      },
      {
        name: 'Retail Launch · Starter',
        users: 20,
        peakRps: 85,
        storageGB: 80,
        dataOutGB: 120,
        osControl: false,
        campusData: false,
        trafficPattern: 'ecommerce',
      },
      {
        name: 'Student Portal · Hybrid',
        users: 800,
        peakRps: 240,
        storageGB: 250,
        dataOutGB: 400,
        osControl: false,
        campusData: true,
        trafficPattern: 'campus',
      },
    ];
    const created = [];
    try {
      for (const demo of demos) {
        let data;
        try {
          data = await api.saveScenario(demo);
        } catch (error) {
          if (error?.status === 404 && (await ensureApiBase())) data = await api.saveScenario(demo);
          else throw error;
        }
        created.push(data.scenario);
      }
      setScenarios((previous) => [...created, ...previous]);
      setApiStatus('online');
      addToast('Three demo scenarios are ready. Open Compare to see them side by side.', 'success');
      refreshHealth();
      return created;
    } catch (error) {
      addToast(error.message || 'Could not create the demo scenarios. Check that the API is running.', 'error');
      return created;
    } finally {
      setSeeding(false);
    }
  }, [addToast, refreshHealth, ensureApiBase]);

  const toggleCompare = useCallback(
    (id) => {
      setCompareIds((previous) => {
        if (previous.includes(id)) return previous.filter((item) => item !== id);
        if (previous.length >= 3) {
          addToast('You can compare up to three scenarios at a time.', 'warning');
          return previous;
        }
        return [...previous, id];
      });
    },
    [addToast],
  );

  const value = useMemo(
    () => ({
      workload,
      estimate,
      estimating,
      engineSource,
      apiStatus,
      health,
      scenarios,
      scenariosLoading,
      scenariosError,
      saving,
      seeding,
      compareIds,
      toasts,
      updateWorkload,
      resetWorkload,
      applyWorkload,
      saveScenario,
      deleteScenario,
      seedDemoScenarios,
      refreshScenarios,
      refreshHealth,
      toggleCompare,
      addToast,
      dismissToast,
    }),
    [
      workload,
      estimate,
      estimating,
      engineSource,
      apiStatus,
      health,
      scenarios,
      scenariosLoading,
      scenariosError,
      saving,
      seeding,
      compareIds,
      toasts,
      updateWorkload,
      resetWorkload,
      applyWorkload,
      saveScenario,
      deleteScenario,
      seedDemoScenarios,
      refreshScenarios,
      refreshHealth,
      toggleCompare,
      addToast,
      dismissToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider.');
  return context;
}
