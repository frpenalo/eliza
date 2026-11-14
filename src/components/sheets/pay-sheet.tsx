"use client";

import { useState } from "react";
import { payOccurrence } from "@/lib/actions/bills";
import { formatShort } from "@/lib/dates";
import { centsToInput } from "@/lib/money";
import type { OccurrenceWithBill } from "@/lib/types";
import { AmountInput, Button, ErrorText, Field, Input, Money, Select, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

export type Option = { id: string; name: string };

export function PaySheet({
  occurrence,
  onClose,
  today,
  assetAccounts,
}: {
  occurrence: OccurrenceWithBill | null;
  onClose: () => void;
  today: string;
  assetAccounts: Option[];
}) {
  return (
    <Sheet open={occurrence !== null} onClose={onClose} title={occurrence ? `Pagar ${occurrence.bill.name}` : ""}>
      {occurrence && <PayForm key={occurrence.id} occurrence={occurrence} onClose={onClose} today={today} assetAccounts={assetAccounts} />}
    </Sheet>
  );
}

function PayForm({
  occurrence,
  onClose,
  today,
  assetAccounts,
}: {
  occurrence: OccurrenceWithBill;
  onClose: () => void;
  today: string;
  assetAccounts: Option[];
}) {
  const [accountId, setAccountId] = useState(occurrence.bill.pay_from_account_id ?? assetAccounts[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState(centsToInput(occurrence.amount_cents));
  const [memo, setMemo] = useState("");
  const { run, pending, error } = useAction(payOccurrence, onClose);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ occurrenceId: occurrence.id, accountId, date, amount, memo });
      }}
    >
      <p className="text-sm text-muted">
        Vence {formatShort(occurrence.due_date)} · <Money cents={occurrence.amount_cents} />
        {occurrence.bill.liability_account_id && " · reduce la deuda, no cuenta como gasto"}
      </p>
      <Field label="Monto pagado">
        <AmountInput value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus className="h-14 text-2xl" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Desde">
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
            {assetAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Nota (opcional)">
        <Input value={memo} onChange={(e) => setMemo(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={pending || !accountId}>
        {pending ? "Guardando…" : "Registrar pago"}
      </Button>
    </form>
  );
}
