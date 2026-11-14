import { addDays, daysBetween, nextDueFromDay } from "@/lib/dates";

/**
 * Derivaciones puras para la sección Crédito (SPEC §10): utilización de las
 * tarjetas y la línea de los 30 días de atraso. No conocen la base de datos.
 */

/** Meta por defecto: quedar en 29 % o menos para reportar por debajo de 30 %. */
export const UTILIZATION_TARGET_BPS = 2_900;

/** Un atraso puede reportarse al buró cuando llega a 30 días después del vencimiento. */
export const REPORTABLE_LATE_DAYS = 30;

export interface CreditCardInput {
  id: string;
  name: string;
  /** Lo que se debe hoy, en positivo. */
  owedCents: number;
  limitCents: number | null;
  /** Día del mes en que cierra el estado de cuenta. */
  statementDay: number | null;
}

/** Utilización en puntos base (3000 = 30 %). Sin límite conocido no se puede calcular. */
export function utilizationBps(owedCents: number, limitCents: number | null): number | null {
  if (!limitCents || limitCents <= 0) return null;
  if (owedCents <= 0) return 0;
  return Math.round((owedCents * 10_000) / limitCents);
}

export type UtilizationBand = "good" | "warn" | "bad";

export function utilizationBand(bps: number): UtilizationBand {
  if (bps < 3_000) return "good";
  if (bps < 5_000) return "warn";
  return "bad";
}

/** Cuánto hay que pagar para que la tarjeta quede en la meta o por debajo. */
export function payToReachCents(
  owedCents: number,
  limitCents: number | null,
  targetBps = UTILIZATION_TARGET_BPS,
): number | null {
  if (!limitCents || limitCents <= 0) return null;
  const allowed = Math.floor((limitCents * targetBps) / 10_000);
  return Math.max(0, owedCents - allowed);
}

export interface CardStatus extends CreditCardInput {
  utilizationBps: number | null;
  payToTargetCents: number | null;
  /** Próximo cierre del estado de cuenta, hoy incluido. */
  nextStatement: string | null;
}

/** Estado de cada tarjeta, de mayor a menor utilización; las que no tienen límite van al final. */
export function cardStatuses(cards: CreditCardInput[], today: string): CardStatus[] {
  return cards
    .map<CardStatus>((c) => ({
      ...c,
      utilizationBps: utilizationBps(c.owedCents, c.limitCents),
      payToTargetCents: payToReachCents(c.owedCents, c.limitCents),
      nextStatement: c.statementDay ? nextDueFromDay(today, c.statementDay) : null,
    }))
    .sort(byUtilizationDesc);
}

function byUtilizationDesc(a: CardStatus, b: CardStatus): number {
  if (a.utilizationBps === null && b.utilizationBps === null) return a.name.localeCompare(b.name, "es");
  if (a.utilizationBps === null) return 1;
  if (b.utilizationBps === null) return -1;
  if (a.utilizationBps !== b.utilizationBps) return b.utilizationBps - a.utilizationBps;
  return a.name.localeCompare(b.name, "es");
}

/** Utilización del conjunto. Solo entran las tarjetas con límite conocido. */
export function totalUtilizationBps(cards: CreditCardInput[]): number | null {
  const known = cards.filter((c) => c.limitCents && c.limitCents > 0);
  if (known.length === 0) return null;
  const owed = known.reduce((s, c) => s + Math.max(0, c.owedCents), 0);
  const limit = known.reduce((s, c) => s + (c.limitCents ?? 0), 0);
  return utilizationBps(owed, limit);
}

export interface PayoffStep {
  id: string;
  name: string;
  payCents: number;
  utilizationAfterBps: number;
}

/**
 * Reparte un dinero extra entre las tarjetas para bajar la utilización: primero
 * la de mayor porcentaje, lo necesario para llegar a la meta, hasta agotar el dinero.
 */
export function payoffPlan(
  cards: CreditCardInput[],
  availableCents: number,
  targetBps = UTILIZATION_TARGET_BPS,
): PayoffStep[] {
  let remaining = Math.max(0, availableCents);
  const steps: PayoffStep[] = [];
  for (const card of cardStatuses(cards, "1970-01-01")) {
    if (remaining <= 0) break;
    const need = payToReachCents(card.owedCents, card.limitCents, targetBps);
    if (!need) continue;
    const pay = Math.min(remaining, need);
    remaining -= pay;
    steps.push({
      id: card.id,
      name: card.name,
      payCents: pay,
      utilizationAfterBps: utilizationBps(card.owedCents - pay, card.limitCents) ?? 0,
    });
  }
  return steps;
}

/** Días de atraso respecto al vencimiento real; 0 si aún no vence. */
export function daysLate(dueDate: string, today: string): number {
  return Math.max(0, daysBetween(dueDate, today));
}

/** Primer día en que el atraso ya puede reportarse al buró. */
export function reportableDate(dueDate: string): string {
  return addDays(dueDate, REPORTABLE_LATE_DAYS);
}

/** Último día para pagar sin llegar a los 30 días de atraso. */
export function lastSafePayDate(dueDate: string): string {
  return addDays(dueDate, REPORTABLE_LATE_DAYS - 1);
}

/** Pagar en esa fecha deja el atraso en 30 días o más. */
export function crossesReportableLine(dueDate: string, payDate: string): boolean {
  return daysBetween(dueDate, payDate) >= REPORTABLE_LATE_DAYS;
}
