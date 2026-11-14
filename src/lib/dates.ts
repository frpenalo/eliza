/**
 * Fechas como "YYYY-MM-DD". Todo el cálculo se hace en UTC sobre la fecha civil
 * para que la zona horaria del servidor o del navegador no corra un día.
 * La semana financiera va de viernes a jueves (día de cobro = viernes).
 */

export type Frequency = "weekly" | "biweekly" | "monthly" | "yearly" | "once";

const DAY_MS = 86_400_000;
const FRIDAY = 5;

function toMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isISODate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMs(s));
}

export function todayISO(timeZone = "America/New_York"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(iso: string, days: number): string {
  return fromMs(toMs(iso) + days * DAY_MS);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

export function dayOfWeek(iso: string): number {
  return new Date(toMs(iso)).getUTCDay();
}

export function isFriday(iso: string): boolean {
  return dayOfWeek(iso) === FRIDAY;
}

/** Viernes de la semana financiera que contiene la fecha. */
export function weekStart(iso: string): string {
  const back = (dayOfWeek(iso) - FRIDAY + 7) % 7;
  return addDays(iso, -back);
}

export function weekEnd(iso: string): string {
  return addDays(weekStart(iso), 6);
}

/**
 * Cobros que llegarán estrictamente después de `from` y estrictamente antes de `due`.
 * El cobro del propio día de vencimiento no cuenta: puede llegar después de pagar.
 */
export function paydaysStrictlyBetween(from: string, due: string): number {
  const gap = (FRIDAY - dayOfWeek(from) + 7) % 7 || 7;
  const firstFriday = toMs(from) + gap * DAY_MS;
  const dueMs = toMs(due);
  if (firstFriday >= dueMs) return 0;
  return Math.floor((dueMs - 1 - firstFriday) / (7 * DAY_MS)) + 1;
}

/** Siguiente vencimiento según la frecuencia; null cuando es un pago único. */
export function advanceDue(iso: string, frequency: Frequency): string | null {
  switch (frequency) {
    case "weekly":
      return addDays(iso, 7);
    case "biweekly":
      return addDays(iso, 14);
    case "monthly":
      return addMonths(iso, 1);
    case "yearly":
      return addMonths(iso, 12);
    case "once":
      return null;
  }
}

function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return fromMs(target.getTime());
}

const shortEs = new Intl.DateTimeFormat("es-US", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});

const longEs = new Intl.DateTimeFormat("es-US", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Primer vencimiento con ese día del mes que sea hoy o después. */
export function nextDueFromDay(today: string, dueDay: number): string {
  const [y, m, d] = today.split("-").map(Number);
  const build = (year: number, month0: number) => {
    const last = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
    const day = Math.min(dueDay, last);
    return `${year}-${String(month0 + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };
  if (dueDay >= d) return build(y, m - 1);
  return m === 12 ? build(y + 1, 0) : build(y, m);
}

export function formatShort(iso: string): string {
  return shortEs.format(new Date(toMs(iso))).replace(/\./g, "");
}

export function formatLong(iso: string): string {
  return longEs.format(new Date(toMs(iso)));
}

export function formatRange(from: string, to: string): string {
  return `${formatShort(from)} – ${formatShort(to)}`;
}
