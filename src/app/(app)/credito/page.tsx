import { Suspense } from "react";
import {
  cardStatuses,
  daysLate,
  payoffPlan,
  reportableDate,
  totalUtilizationBps,
  type CreditCardInput,
} from "@/lib/credit";
import { requireSpace } from "@/lib/dal";
import { todayISO } from "@/lib/dates";
import { totalInAccounts } from "@/lib/ledger";
import { listAccounts, listCreditScores, listEnvelopes, listPendingOccurrences } from "@/lib/queries";
import { Credito } from "./credito";
import Loading from "../loading";

export const metadata = { title: "Crédito" };

async function CreditoContent() {
  const { supabase, space } = await requireSpace();
  const today = todayISO();
  const [accounts, envelopes, pending, scores] = await Promise.all([
    listAccounts(supabase, space.id),
    listEnvelopes(supabase, space.id),
    listPendingOccurrences(supabase, space.id),
    listCreditScores(supabase, space.id),
  ]);

  const cards: CreditCardInput[] = accounts
    .filter((a) => a.type === "credit_card")
    .map((a) => ({
      id: a.id,
      name: a.name,
      owedCents: -a.balance_cents,
      limitCents: a.credit_limit_cents,
      statementDay: a.statement_day ?? null,
    }));

  const freeCents = totalInAccounts(accounts) - envelopes.reduce((s, e) => s + e.funds_cents, 0);

  const late = pending
    .filter((o) => o.bill.liability_account_id && o.due_date < today)
    .map((o) => ({
      id: o.id,
      name: o.bill.name,
      dueDate: o.due_date,
      payBy: o.pay_by ?? null,
      amountCents: o.amount_cents,
      daysLate: daysLate(o.due_date, today),
      reportableOn: reportableDate(o.due_date),
    }))
    .sort((a, b) => b.daysLate - a.daysLate);

  return (
    <Credito
      today={today}
      cards={cardStatuses(cards, today)}
      totalBps={totalUtilizationBps(cards)}
      freeCents={freeCents}
      plan={payoffPlan(cards, freeCents)}
      late={late}
      scores={scores}
    />
  );
}

export default function CreditoPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CreditoContent />
    </Suspense>
  );
}
