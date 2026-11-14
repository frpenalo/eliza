import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { AllocateInput, BillAsk } from "@/lib/engine/allocate";
import { addDays, weekEnd, weekStart } from "@/lib/dates";
import { payByDate, periodTotals, totalDebt, totalInAccounts } from "@/lib/ledger";
import type {
  Account,
  AccountWithBalance,
  Bill,
  Category,
  CreditScore,
  Envelope,
  EnvelopeWithFunds,
  OccurrenceWithBill,
  TransactionRow,
} from "@/lib/types";

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export async function listAccounts(sb: ServerSupabase, spaceId: string, includeClosed = false) {
  let q = sb.from("accounts").select("*").eq("space_id", spaceId).order("created_at");
  if (!includeClosed) q = q.is("closed_at", null);
  const accounts = must(await q) as Account[];
  const balances = must(
    await sb.from("account_balances").select("account_id, balance_cents").eq("space_id", spaceId),
  ) as { account_id: string; balance_cents: number }[];
  const byId = new Map(balances.map((b) => [b.account_id, Number(b.balance_cents)]));
  return accounts.map<AccountWithBalance>((a) => ({
    ...a,
    balance_cents: byId.get(a.id) ?? a.opening_balance_cents,
  }));
}

export async function listCategories(sb: ServerSupabase, spaceId: string, includeArchived = false) {
  let q = sb.from("categories").select("*").eq("space_id", spaceId).order("kind").order("sort").order("name");
  if (!includeArchived) q = q.eq("archived", false);
  return must(await q) as Category[];
}

export async function listEnvelopes(sb: ServerSupabase, spaceId: string) {
  const envelopes = must(
    await sb.from("envelopes").select("*").eq("space_id", spaceId).eq("archived", false).order("sort").order("name"),
  ) as Envelope[];
  const funds = must(
    await sb.from("envelope_funds").select("envelope_id, funds_cents").eq("space_id", spaceId),
  ) as { envelope_id: string; funds_cents: number }[];
  const byId = new Map(funds.map((f) => [f.envelope_id, Number(f.funds_cents)]));
  return envelopes.map<EnvelopeWithFunds>((e) => ({ ...e, funds_cents: byId.get(e.id) ?? 0 }));
}

export async function listBills(sb: ServerSupabase, spaceId: string) {
  return must(
    await sb.from("bills").select("*").eq("space_id", spaceId).eq("active", true).order("next_due"),
  ) as Bill[];
}

export async function listPendingOccurrences(sb: ServerSupabase, spaceId: string) {
  const rows = must(
    await sb
      .from("bill_occurrences")
      .select("*, bill:bills(*)")
      .eq("space_id", spaceId)
      .eq("status", "pending")
      .order("due_date"),
  ) as OccurrenceWithBill[];
  return rows
    .filter((r) => r.bill && r.bill.active)
    .sort((a, b) => payByDate(a).localeCompare(payByDate(b)));
}

export async function listPaidOccurrences(sb: ServerSupabase, spaceId: string, limit = 20) {
  return must(
    await sb
      .from("bill_occurrences")
      .select("*, bill:bills(*)")
      .eq("space_id", spaceId)
      .eq("status", "paid")
      .order("paid_at", { ascending: false })
      .limit(limit),
  ) as OccurrenceWithBill[];
}

/** Puntajes del más reciente al más antiguo. Null si la tabla todavía no existe en la base. */
export async function listCreditScores(sb: ServerSupabase, spaceId: string): Promise<CreditScore[] | null> {
  const res = await sb
    .from("credit_scores")
    .select("id, date, score, source")
    .eq("space_id", spaceId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(24);
  if (res.error) {
    if (res.error.code === "PGRST205" || res.error.code === "42P01") return null;
    throw new Error(res.error.message);
  }
  return res.data as CreditScore[];
}

export interface TransactionFilter {
  from?: string;
  to?: string;
  q?: string;
  categoryId?: string;
  accountId?: string;
  limit?: number;
}

export async function listTransactions(sb: ServerSupabase, spaceId: string, f: TransactionFilter = {}) {
  let q = sb
    .from("transactions")
    .select("*, account:accounts(name, type), category:categories(name)")
    .eq("space_id", spaceId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(f.limit ?? 200);
  if (f.from) q = q.gte("date", f.from);
  if (f.to) q = q.lte("date", f.to);
  if (f.categoryId) q = q.eq("category_id", f.categoryId);
  if (f.accountId) q = q.eq("account_id", f.accountId);
  if (f.q) {
    const term = `%${f.q.replace(/[%_]/g, "")}%`;
    q = q.or(`payee.ilike.${term},memo.ilike.${term}`);
  }
  return must(await q) as TransactionRow[];
}

export interface Summary {
  inAccountsCents: number;
  reservedCents: number;
  freeCents: number;
  debtCents: number;
  weekIncomeCents: number;
  weekExpenseCents: number;
  weekStart: string;
  weekEnd: string;
  accounts: AccountWithBalance[];
  envelopes: EnvelopeWithFunds[];
  upcoming: OccurrenceWithBill[];
  overdue: OccurrenceWithBill[];
  negativeEnvelopes: EnvelopeWithFunds[];
}

export async function getSummary(sb: ServerSupabase, spaceId: string, today: string): Promise<Summary> {
  const ws = weekStart(today);
  const we = weekEnd(today);
  const [accounts, envelopes, pending, weekTx] = await Promise.all([
    listAccounts(sb, spaceId),
    listEnvelopes(sb, spaceId),
    listPendingOccurrences(sb, spaceId),
    listTransactions(sb, spaceId, { from: ws, to: we, limit: 1000 }),
  ]);
  const inAccountsCents = totalInAccounts(accounts);
  const reservedCents = envelopes.reduce((s, e) => s + e.funds_cents, 0);
  const totals = periodTotals(weekTx);
  const horizon = addDays(today, 14);
  return {
    inAccountsCents,
    reservedCents,
    freeCents: inAccountsCents - reservedCents,
    debtCents: totalDebt(accounts),
    weekIncomeCents: totals.incomeCents,
    weekExpenseCents: totals.expenseCents,
    weekStart: ws,
    weekEnd: we,
    accounts,
    envelopes,
    upcoming: pending.filter((o) => payByDate(o) >= today && payByDate(o) <= horizon),
    overdue: pending.filter((o) => payByDate(o) < today),
    negativeEnvelopes: envelopes.filter((e) => e.funds_cents < 0),
  };
}

/** Arma la entrada del motor de reparto con el estado real de facturas y sobres. */
export async function buildAllocateInput(
  sb: ServerSupabase,
  spaceId: string,
  date: string,
): Promise<Omit<AllocateInput, "incomeCents">> {
  const [pending, envelopes, categories] = await Promise.all([
    listPendingOccurrences(sb, spaceId),
    listEnvelopes(sb, spaceId),
    listCategories(sb, spaceId, true),
  ]);
  const envByBill = new Map(envelopes.filter((e) => e.bill_id).map((e) => [e.bill_id as string, e]));
  const catTier = new Map(categories.map((c) => [c.id, c.tier]));

  const bills: BillAsk[] = [];
  for (const occ of pending) {
    const env = envByBill.get(occ.bill_id);
    if (!env) continue;
    const essential = occ.bill.category_id ? catTier.get(occ.bill.category_id) === 1 : false;
    bills.push({
      occurrenceId: occ.id,
      envelopeId: env.id,
      name: occ.bill.name,
      dueDate: payByDate(occ),
      officialDueDate: occ.pay_by ? occ.due_date : undefined,
      targetCents: occ.amount_cents,
      fundsCents: env.funds_cents,
      tier: essential && !occ.bill.liability_account_id ? 1 : 2,
    });
  }

  const spending = envelopes
    .filter((e) => e.kind === "spending")
    .map((e) => ({
      envelopeId: e.id,
      name: e.name,
      weeklyTargetCents: e.weekly_target_cents ?? 0,
      fundsCents: e.funds_cents,
    }));

  const savingsEnv = envelopes.find((e) => e.kind === "savings");
  const savings = savingsEnv
    ? {
        envelopeId: savingsEnv.id,
        name: savingsEnv.name,
        weeklyFixedCents: savingsEnv.weekly_target_cents ? savingsEnv.weekly_target_cents : null,
        pctBps: savingsEnv.savings_pct_bps,
      }
    : null;

  return { date, bills, spending, savings };
}
