const inrFormatter = (digits) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export function inr(value, digits = 0) {
  const number = Number(value);
  return `₹${inrFormatter(digits).format(Number.isFinite(number) ? number : 0)}`;
}

export function inrCompact(value) {
  const number = Number(value) || 0;
  const absolute = Math.abs(number);
  const sign = number < 0 ? '-' : '';
  if (absolute >= 10000000) return `${sign}₹${(absolute / 10000000).toFixed(absolute >= 100000000 ? 0 : 1)} Cr`;
  if (absolute >= 100000) return `${sign}₹${(absolute / 100000).toFixed(absolute >= 1000000 ? 0 : 1)} L`;
  if (absolute >= 1000) return `${sign}₹${(absolute / 1000).toFixed(absolute >= 10000 ? 0 : 1)}k`;
  return `${sign}₹${Math.round(absolute)}`;
}

export function formatNumber(value, digits = 0) {
  const number = Number(value);
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(Number.isFinite(number) ? number : 0);
}

export function formatPct(value, digits = 0) {
  const number = Number(value);
  return `${formatNumber(Number.isFinite(number) ? number : 0, digits)}%`;
}

export function formatHour(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const OPTION_COLORS = {
  'ondemand-iaas': '#3B82F6',
  'reserved-iaas': '#22D3EE',
  paas: '#8B5CF6',
  saas: '#60A5FA',
  onpremise: '#F59E0B',
};

export const OPTION_SHORT = {
  'ondemand-iaas': 'On-demand',
  'reserved-iaas': 'Reserved',
  paas: 'PaaS',
  saas: 'SaaS',
  onpremise: 'On-premise',
};
