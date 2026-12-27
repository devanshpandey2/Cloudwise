const STORAGE_KEY = 'cloudwise:api-base';

export function getApiBase() {
  const env = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (env) return env;
  try {
    const stored = (window.localStorage.getItem(STORAGE_KEY) || '').replace(/\/$/, '');
    if (stored) return stored;
  } catch {
    // Private mode can block localStorage.
  }
  return '';
}

export function setApiBase(url) {
  const clean = String(url || '').trim().replace(/\/$/, '');
  try {
    if (clean) window.localStorage.setItem(STORAGE_KEY, clean);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors; the in-memory value still applies for this session.
  }
  return clean;
}

export const API_BASE = getApiBase();

export async function apiRequest(path, { method = 'GET', body, headers, signal } = {}) {
  const base = getApiBase();
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    const wrapped = new Error('The CloudWise API is not reachable.');
    wrapped.cause = error;
    wrapped.status = 0;
    throw wrapped;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Some proxy errors return HTML instead of JSON.
  }

  if (!response.ok) {
    const error = new Error(data?.message || `Request failed with status ${response.status}.`);
    error.status = response.status;
    error.details = data?.details;
    throw error;
  }
  return data;
}

export const api = {
  health: (signal) => apiRequest('/health', { signal }),
  estimate: (workload, signal) => apiRequest('/api/estimate', { method: 'POST', body: workload, signal }),
  listScenarios: () => apiRequest('/api/scenarios'),
  saveScenario: (workload) => apiRequest('/api/scenarios', { method: 'POST', body: workload }),
  deleteScenario: (id, adminKey) =>
    apiRequest(`/api/scenarios/${id}`, {
      method: 'DELETE',
      headers: adminKey ? { 'x-admin-key': adminKey } : undefined,
    }),
};
