// Formato numérico español: separador de miles "." y decimal ",".
// Centraliza el formato para garantizar coherencia en KPIs, tablas, ejes y tooltips.
// useGrouping: 'always' fuerza el separador también para 4 dígitos (1000-9999),
// que con el comportamiento por defecto del Intl quedan sin separador en es-ES.

const LOCALE = 'es-ES';
const GROUPING = { useGrouping: 'always' };

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

// Entero con separador de miles. Ej: 1234567 -> "1.234.567"; 1000 -> "1.000".
export function fmtInt(value, fallback = '0') {
  const n = toNumber(value);
  if (n === null) return fallback;
  return Math.trunc(n).toLocaleString(LOCALE, GROUPING);
}

// Decimal con un número fijo de dígitos. Ej: 23.4 -> "23,40"; 1234.5 -> "1.234,50".
export function fmtDec(value, digits = 2, fallback = '0') {
  const n = toNumber(value);
  if (n === null) return fallback;
  return n.toLocaleString(LOCALE, {
    ...GROUPING,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// Decimal con dígitos máximos pero sin obligar a mostrar ceros a la derecha.
// Ej: 23 -> "23"; 23.5 -> "23,5"; 23.456 -> "23,46"; 1234 -> "1.234".
export function fmtNum(value, maxDigits = 2, fallback = '0') {
  const n = toNumber(value);
  if (n === null) return fallback;
  return n.toLocaleString(LOCALE, {
    ...GROUPING,
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  });
}

// Porcentaje con sufijo "%". Ej: 23.4 -> "23,4 %".
export function fmtPct(value, digits = 1, fallback = '—') {
  const n = toNumber(value);
  if (n === null) return fallback;
  return `${fmtDec(n, digits)} %`;
}

// Minutos. Ej: 23.4 -> "23,4 min".
export function fmtMin(value, digits = 1, fallback = '—') {
  const n = toNumber(value);
  if (n === null) return fallback;
  return `${fmtDec(n, digits)} min`;
}

// Formato automático para ejes/tooltips: entero si es entero, si no 1 decimal.
export function fmtAuto(value) {
  const n = toNumber(value);
  if (n === null) return '0';
  if (Number.isInteger(n)) return n.toLocaleString(LOCALE, GROUPING);
  return fmtDec(n, 1);
}

// Formatter para tooltips de Recharts: devuelve [valor formateado, nombre].
export function tooltipNum(value, name) {
  return [fmtAuto(value), name];
}

// Formatter para ticks de ejes Recharts: cifras compactas con separador de miles.
export function axisTick(value) {
  return fmtAuto(value);
}
