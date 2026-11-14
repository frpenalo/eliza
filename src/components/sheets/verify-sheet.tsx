"use client";

import { useState } from "react";
import { verifyBalance } from "@/lib/actions/accounts";
import { isAsset } from "@/lib/ledger";
import { centsToInput } from "@/lib/money";
import type { AccountWithBalance } from "@/lib/types";
import { AmountInput, Button, ErrorText, Field, Input, Money, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

export function VerifySheet({
  account,
  onClose,
  today,
}: {
  account: AccountWithBalance | null;
  onClose: () => void;
  today: string;
}) {
  return (
    <Sheet open={account !== null} onClose={onClose} title={account ? `Verificar ${account.name}` : ""}>
      {account && <VerifyForm key={account.id} account={account} onClose={onClose} today={today} />}
    </Sheet>
  );
}

function VerifyForm({ account, onClose, today }: { account: AccountWithBalance; onClose: () => void; today: string }) {
  const liability = !isAsset(account.type);
  const [balance, setBalance] = useState(centsToInput(account.verified_balance_cents ?? account.balance_cents));
  const [date, setDate] = useState(today);
  const { run, pending, error } = useAction(verifyBalance, onClose);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ id: account.id, balance, date });
      }}
    >
      <p className="text-sm text-muted">
        Eliza tiene registrado{" "}
        <Money cents={liability ? -account.balance_cents : account.balance_cents} className="font-medium text-fg" />. Escribe lo
        que muestra el banco para comparar.
      </p>
      <Field label={liability ? "Deuda según el banco" : "Saldo según el banco"}>
        <AmountInput value={balance} onChange={(e) => setBalance(e.target.value)} required autoFocus className="h-14 text-2xl" />
      </Field>
      <Field label="Fecha de la consulta">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : "Guardar verificación"}
      </Button>
    </form>
  );
}
