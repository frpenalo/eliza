import { Suspense } from "react";
import { requireSpace } from "@/lib/dal";
import { todayISO } from "@/lib/dates";
import { isAsset } from "@/lib/ledger";
import { buildAllocateInput, listAccounts, listCategories } from "@/lib/queries";
import { Empty, LinkButton } from "@/components/ui";
import { CobreFlow } from "./cobre-flow";
import Loading from "../loading";

export const metadata = { title: "Cobré" };

async function CobreContent() {
  const { supabase, space } = await requireSpace();
  const today = todayISO();
  const [accounts, categories, base] = await Promise.all([
    listAccounts(supabase, space.id),
    listCategories(supabase, space.id),
    buildAllocateInput(supabase, space.id, today),
  ]);
  const assetAccounts = accounts.filter((a) => isAsset(a.type));

  if (assetAccounts.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Cobré</h1>
        <Empty>Necesitas una cuenta de cheques, ahorros o efectivo donde entre el dinero.</Empty>
        <LinkButton href="/cuentas">Crear cuenta</LinkButton>
      </div>
    );
  }

  return (
    <CobreFlow
      today={today}
      accounts={assetAccounts.map((a) => ({ id: a.id, name: a.name }))}
      incomeCategories={categories.filter((c) => c.kind === "income").map((c) => ({ id: c.id, name: c.name }))}
      base={base}
    />
  );
}

export default function CobrePage() {
  return (
    <Suspense fallback={<Loading />}>
      <CobreContent />
    </Suspense>
  );
}
