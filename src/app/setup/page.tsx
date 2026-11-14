import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/dal";
import { todayISO } from "@/lib/dates";
import { isAsset } from "@/lib/ledger";
import { listAccounts, listBills, listCategories, listEnvelopes } from "@/lib/queries";
import type { Space } from "@/lib/types";
import { SetupWizard } from "./setup-wizard";

export const metadata = { title: "Configuración inicial" };

async function Wizard({ searchParams }: { searchParams: Promise<{ paso?: string }> }) {
  const { paso } = await searchParams;
  const { supabase } = await requireUser();
  const { data } = await supabase.from("spaces").select("id, name, kind").order("created_at").limit(1);
  const space = ((data ?? []) as Space[])[0] ?? null;
  const step = Math.min(Math.max(Number(paso) || 1, 1), 4);

  if (!space && step > 1) redirect("/setup?paso=1");
  if (space && step === 1) redirect("/setup?paso=2");

  const today = todayISO();
  if (!space) {
    return <SetupWizard step={1} today={today} space={null} accounts={[]} categories={[]} bills={[]} envelopes={[]} />;
  }

  const [accounts, categories, bills, envelopes] = await Promise.all([
    listAccounts(supabase, space.id),
    listCategories(supabase, space.id),
    listBills(supabase, space.id),
    listEnvelopes(supabase, space.id),
  ]);

  return (
    <SetupWizard
      step={step}
      today={today}
      space={space}
      accounts={accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, isAsset: isAsset(a.type), balance_cents: a.balance_cents }))}
      categories={categories}
      bills={bills}
      envelopes={envelopes}
    />
  );
}

export default function SetupPage(props: { searchParams: Promise<{ paso?: string }> }) {
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-8">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-card" />}>
        <Wizard searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
