"use client";

import { useState } from "react";
import { updateCreditInfo } from "@/lib/actions/credit";
import type { CardStatus } from "@/lib/credit";
import { centsToInput } from "@/lib/money";
import { AmountInput, Button, ErrorText, Field, Input, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

export function CreditSheet({ card, onClose }: { card: CardStatus | null; onClose: () => void }) {
  return (
    <Sheet open={card !== null} onClose={onClose} title={card ? `Datos de crédito de ${card.name}` : ""}>
      {card && <CreditForm key={card.id} card={card} onClose={onClose} />}
    </Sheet>
  );
}

function CreditForm({ card, onClose }: { card: CardStatus; onClose: () => void }) {
  const [creditLimit, setCreditLimit] = useState(card.limitCents ? centsToInput(card.limitCents) : "");
  const [statementDay, setStatementDay] = useState(card.statementDay ? String(card.statementDay) : "");
  const { run, pending, error } = useAction(updateCreditInfo, onClose);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ id: card.id, creditLimit, statementDay });
      }}
    >
      <Field label="Límite de crédito" hint="Sin límite la tarjeta no entra en el cálculo de utilización.">
        <AmountInput value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} autoFocus />
      </Field>
      <Field label="Día de corte" hint="El día del mes en que cierra el estado de cuenta. Sale en el estado de cuenta o en la app del banco.">
        <Input inputMode="numeric" value={statementDay} onChange={(e) => setStatementDay(e.target.value)} placeholder="20" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
