import { Suspense } from "react";
import { requireSpace } from "@/lib/dal";
import { todayISO } from "@/lib/dates";
import { listAccounts } from "@/lib/queries";
import { Cuentas } from "./cuentas";
import Loading from "../loading";

export const metadata = { title: "Cuentas" };

async function CuentasContent() {
  const { supabase, space } = await requireSpace();
  const accounts = await listAccounts(supabase, space.id);
  return <Cuentas today={todayISO()} accounts={accounts} />;
}

export default function CuentasPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CuentasContent />
    </Suspense>
  );
}
