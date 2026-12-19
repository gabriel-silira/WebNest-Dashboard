const numberFmt = new Intl.NumberFormat('pt-BR');
const compactFmt = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const oneDecimal = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const longDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });
const dateWithYear = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });

// 'YYYY-MM-DD' -> Date ao meio-dia (evita deslocamento de fuso)
const toDate = (iso) => new Date(`${iso}T12:00:00`);

export const formatNumber = (n) => numberFmt.format(n);
export const formatCompact = (n) => compactFmt.format(n);
export const formatPercent = (n) => `${n.toLocaleString('pt-BR', oneDecimal)}%`;

export function formatMetric(value, format) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return '—';
  }
  if (format === 'percent') return formatPercent(value);
  if (format === 'compact') return formatCompact(value);
  return formatNumber(value);
}

export function formatChange({ value, unit }) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const abs = Math.abs(value).toLocaleString('pt-BR', oneDecimal);
  return `${sign}${abs}${unit === 'pp' ? ' p.p.' : '%'}`;
}

function formatDate(iso, formatter) {
  const date = toDate(iso);
  return Number.isNaN(date.getTime()) ? '—' : formatter.format(date);
}

export const formatShortDate = (iso) => formatDate(iso, shortDate).replace('.', '');
export const formatLongDate = (iso) => formatDate(iso, longDate);
export const formatDateWithYear = (iso) => formatDate(iso, dateWithYear).replaceAll('.', '');
