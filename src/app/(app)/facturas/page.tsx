import { Suspense } from "react";
import { requireSpace } from "@/lib/dal";
import { todayISO } from "@/lib/dates";
import { isAsset } from "@/lib/ledger";
import { listAccounts, listCategories, listEnvelopes, listPaidOccurrences, listPendingOccurrences } from "@/lib/queries";
import { Facturas } from "./facturas";
import Loading from "../loading";

export const metadata = { title: "Facturas" };

async function FacturasContent() {
  const { supabase, space } = await requireSpace();
  const today = todayISO();
  const [pending, paid, accounts, categories, envelopes] = await Promise.all([
    listPendingOccurrences(supabase, space.id),
    listPaidOccurrences(supabase, space.id, 15),
    listAccounts(supabase, space.id),
    listCategories(supabase, space.id),
    listEnvelopes(supabase, space.id),
  ]);

  return (
    <Facturas
      today={today}
      pending={pending}
      paid={paid}
      fundsByBill={Object.fromEntries(envelopes.filter((e) => e.bill_id).map((e) => [e.bill_id as string, e.funds_cents]))}
      assetAccounts={accounts.filter((a) => isAsset(a.type)).map((a) => ({ id: a.id, name: a.name }))}
      liabilityAccounts={accounts.filter((a) => !isAsset(a.type)).map((a) => ({ id: a.id, name: a.name }))}
      expenseCategories={categories.filter((c) => c.kind === "expense").map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}

export default function FacturasPage() {
  return (
    <Suspense fallback={<Loading />}>
      <FacturasContent />
    </Suspense>
  );
}
