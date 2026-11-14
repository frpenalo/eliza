import { Suspense } from "react";
import { requireSpace } from "@/lib/dal";
import { addDays, formatRange, isISODate, todayISO, weekStart } from "@/lib/dates";
import { isAsset } from "@/lib/ledger";
import { listAccounts, listCategories, listEnvelopes, listBills, listTransactions } from "@/lib/queries";
import { Movimientos } from "./movimientos";
import Loading from "../loading";

export const metadata = { title: "Movimientos" };

type Search = { semana?: string; q?: string; cat?: string; todo?: string };

async function MovimientosContent({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase, space } = await requireSpace();
  const today = todayISO();
  const all = sp.todo === "1";
  const ws = sp.semana && isISODate(sp.semana) ? weekStart(sp.semana) : weekStart(today);
  const we = addDays(ws, 6);
  const q = sp.q?.trim() || undefined;
  const categoryId = sp.cat || undefined;

  const [accounts, categories, envelopes, bills, transactions] = await Promise.all([
    listAccounts(supabase, space.id),
    listCategories(supabase, space.id),
    listEnvelopes(supabase, space.id),
    listBills(supabase, space.id),
    listTransactions(supabase, space.id, all ? { q, categoryId, limit: 300 } : { from: ws, to: we, q, categoryId }),
  ]);

  const debtEnvelopes = envelopes
    .filter((e) => e.kind === "bill" && e.bill_id)
    .map((e) => {
      const bill = bills.find((b) => b.id === e.bill_id);
      return bill?.liability_account_id ? { id: e.id, name: e.name, liabilityAccountId: bill.liability_account_id } : null;
    })
    .filter((x): x is { id: string; name: string; liabilityAccountId: string } => x !== null);

  return (
    <Movimientos
      today={today}
      weekStart={ws}
      weekLabel={formatRange(ws, we)}
      all={all}
      q={q ?? ""}
      categoryId={categoryId ?? ""}
      transactions={transactions}
      accounts={accounts.map((a) => ({ id: a.id, name: a.name, isAsset: isAsset(a.type) }))}
      expenseCategories={categories.filter((c) => c.kind === "expense").map((c) => ({ id: c.id, name: c.name }))}
      debtEnvelopes={debtEnvelopes}
    />
  );
}

export default function MovimientosPage(props: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={<Loading />}>
      <MovimientosContent searchParams={props.searchParams} />
    </Suspense>
  );
}
