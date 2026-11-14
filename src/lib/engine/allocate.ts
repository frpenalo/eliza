import { paydaysStrictlyBetween } from "@/lib/dates";

/**
 * Regla de reparto (SPEC §3). Función pura: recibe el cobro y el estado de los
 * sobres, devuelve una propuesta editable. Nada se guarda aquí.
 *
 * Niveles: 1 vivienda y servicios · 2 mínimos de deuda · 3 gasto semanal · 4 ahorro.
 * Lo que sobra después del nivel 4 es Libre.
 */

export type Tier = 1 | 2 | 3 | 4;

export interface BillAsk {
  occurrenceId: string;
  envelopeId: string;
  name: string;
  /** Fecha que cuenta para el reparto: la de pago planeada si se movió, si no el vencimiento. */
  dueDate: string;
  /** Vencimiento real, solo cuando el pago se movió. */
  officialDueDate?: string;
  targetCents: number;
  fundsCents: number;
  tier: 1 | 2;
}

export interface SpendingAsk {
  envelopeId: string;
  name: string;
  weeklyTargetCents: number;
  fundsCents: number;
}

export interface SavingsAsk {
  envelopeId: string;
  name: string;
  weeklyFixedCents: number | null;
  pctBps: number | null;
}

export interface AllocateInput {
  incomeCents: number;
  date: string;
  bills: BillAsk[];
  spending: SpendingAsk[];
  savings: SavingsAsk | null;
}

export interface AllocationLine {
  envelopeId: string;
  name: string;
  tier: Tier;
  dueDate?: string;
  officialDueDate?: string;
  paydaysLeft?: number;
  askedCents: number;
  allocatedCents: number;
}

export interface Deficit {
  envelopeId: string;
  name: string;
  tier: Tier;
  dueDate?: string;
  officialDueDate?: string;
  missingCents: number;
  /** Nivel 1 o 2 que vence antes del próximo cobro y no quedó cubierto. */
  atRisk: boolean;
}

export interface AllocationResult {
  lines: AllocationLine[];
  freeCents: number;
  totalAllocatedCents: number;
  deficits: Deficit[];
}

export function allocate(input: AllocateInput): AllocationResult {
  const { incomeCents, date } = input;
  if (!Number.isInteger(incomeCents) || incomeCents < 0) {
    throw new Error("incomeCents debe ser un entero >= 0");
  }

  const lines: AllocationLine[] = [];

  for (const bill of input.bills) {
    const missing = bill.targetCents - bill.fundsCents;
    if (missing <= 0) continue;
    const paydaysLeft = 1 + paydaysStrictlyBetween(date, bill.dueDate);
    const asked = Math.min(missing, Math.ceil(missing / paydaysLeft));
    lines.push({
      envelopeId: bill.envelopeId,
      name: bill.name,
      tier: bill.tier,
      dueDate: bill.dueDate,
      officialDueDate: bill.officialDueDate,
      paydaysLeft,
      askedCents: asked,
      allocatedCents: 0,
    });
  }

  for (const env of input.spending) {
    const asked = Math.max(0, env.weeklyTargetCents - env.fundsCents);
    if (asked <= 0) continue;
    lines.push({
      envelopeId: env.envelopeId,
      name: env.name,
      tier: 3,
      askedCents: asked,
      allocatedCents: 0,
    });
  }

  if (input.savings) {
    const s = input.savings;
    const asked =
      s.weeklyFixedCents ??
      (s.pctBps ? Math.round((incomeCents * s.pctBps) / 10_000) : 0);
    if (asked > 0) {
      lines.push({
        envelopeId: s.envelopeId,
        name: s.name,
        tier: 4,
        askedCents: asked,
        allocatedCents: 0,
      });
    }
  }

  lines.sort(compareLines);

  let remaining = incomeCents;
  for (const line of lines) {
    const give = Math.min(remaining, line.askedCents);
    line.allocatedCents = give;
    remaining -= give;
  }

  const deficits: Deficit[] = lines
    .filter((l) => l.allocatedCents < l.askedCents)
    .map((l) => ({
      envelopeId: l.envelopeId,
      name: l.name,
      tier: l.tier,
      dueDate: l.dueDate,
      officialDueDate: l.officialDueDate,
      missingCents: l.askedCents - l.allocatedCents,
      atRisk: l.tier <= 2 && l.paydaysLeft === 1,
    }));

  return {
    lines,
    freeCents: remaining,
    totalAllocatedCents: incomeCents - remaining,
    deficits,
  };
}

function compareLines(a: AllocationLine, b: AllocationLine): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  if (a.dueDate && !b.dueDate) return -1;
  if (!a.dueDate && b.dueDate) return 1;
  return a.name.localeCompare(b.name, "es");
}
