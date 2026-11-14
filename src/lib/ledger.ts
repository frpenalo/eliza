/**
 * Derivaciones puras sobre movimientos. Reflejan las vistas SQL
 * (account_balances, envelope_funds) para poder probarlas sin base de datos
 * y para calcular totales de la semana en el servidor.
 */

export type AccountType = "checking" | "savings" | "cash" | "credit_card" | "loan";

export const ASSET_TYPES: AccountType[] = ["checking", "savings", "cash"];
export const LIABILITY_TYPES: AccountType[] = ["credit_card", "loan"];

export interface LedgerTx {
  account_id: string;
  amount_cents: number;
  transfer_id: string | null;
  envelope_id: string | null;
  category_id?: string | null;
}

export function isAsset(type: AccountType): boolean {
  return ASSET_TYPES.includes(type);
}

export function accountBalance(openingCents: number, txs: LedgerTx[], accountId: string): number {
  return txs
    .filter((t) => t.account_id === accountId)
    .reduce((sum, t) => sum + t.amount_cents, openingCents);
}

/** Ingresos y gastos del periodo. Las dos patas de una transferencia no cuentan. */
export function periodTotals(txs: LedgerTx[]): { incomeCents: number; expenseCents: number } {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const t of txs) {
    if (t.transfer_id) continue;
    if (t.amount_cents > 0) incomeCents += t.amount_cents;
    else expenseCents += -t.amount_cents;
  }
  return { incomeCents, expenseCents };
}

export interface LedgerAllocation {
  envelope_id: string;
  amount_cents: number;
}

/** Fondos de un sobre = asignaciones recibidas menos salidas cargadas al sobre. */
export function envelopeFunds(
  envelopeId: string,
  allocations: LedgerAllocation[],
  txs: LedgerTx[],
): number {
  const received = allocations
    .filter((a) => a.envelope_id === envelopeId)
    .reduce((s, a) => s + a.amount_cents, 0);
  const spent = txs
    .filter((t) => t.envelope_id === envelopeId && t.amount_cents < 0)
    .reduce((s, t) => s + -t.amount_cents, 0);
  return received - spent;
}

export function totalDebt(accounts: { type: AccountType; balance_cents: number }[]): number {
  return accounts
    .filter((a) => !isAsset(a.type))
    .reduce((s, a) => s + -a.balance_cents, 0);
}

export function totalInAccounts(accounts: { type: AccountType; balance_cents: number }[]): number {
  return accounts
    .filter((a) => isAsset(a.type))
    .reduce((s, a) => s + a.balance_cents, 0);
}

/** Fecha que cuenta para el reparto y las alertas: la planeada si el pago se movió, si no el vencimiento. */
export function payByDate(o: { due_date: string; pay_by: string | null }): string {
  return o.pay_by ?? o.due_date;
}
