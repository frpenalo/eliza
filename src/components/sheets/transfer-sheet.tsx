"use client";

import { useState } from "react";
import { createTransfer } from "@/lib/actions/transactions";
import { AmountInput, Button, ErrorText, Field, Input, Select, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

export type AccountOption = { id: string; name: string; isAsset: boolean };
export type DebtEnvelopeOption = { id: string; name: string; liabilityAccountId: string };

export function TransferSheet({
  open,
  onClose,
  today,
  accounts,
  debtEnvelopes,
}: {
  open: boolean;
  onClose: () => void;
  today: string;
  accounts: AccountOption[];
  debtEnvelopes: DebtEnvelopeOption[];
}) {
  const assets = accounts.filter((a) => a.isAsset);
  const [fromId, setFromId] = useState(assets[0]?.id ?? "");
  const [toId, setToId] = useState(accounts.find((a) => a.id !== assets[0]?.id)?.id ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [memo, setMemo] = useState("");

  // Si el destino es una tarjeta o préstamo, el pago sale del sobre de su mínimo.
  const suggestedEnvelope = debtEnvelopes.find((e) => e.liabilityAccountId === toId) ?? null;
  const toIsLiability = accounts.find((a) => a.id === toId)?.isAsset === false;

  const { run, pending, error } = useAction(createTransfer, () => {
    setAmount("");
    setMemo("");
    onClose();
  });

  return (
    <Sheet open={open} onClose={onClose} title="Transferencia o pago de tarjeta">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run({
            fromAccountId: fromId,
            toAccountId: toId,
            date,
            amount,
            memo,
            envelopeId: suggestedEnvelope?.id ?? null,
          });
        }}
      >
        <Field label="Monto">
          <AmountInput value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required className="h-14 text-2xl" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desde">
            <Select value={fromId} onChange={(e) => setFromId(e.target.value)}>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hacia">
            <Select value={toId} onChange={(e) => setToId(e.target.value)}>
              {accounts
                .filter((a) => a.id !== fromId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        <Field label="Fecha">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Nota (opcional)">
          <Input value={memo} onChange={(e) => setMemo(e.target.value)} />
        </Field>
        {toIsLiability && (
          <p className="text-xs text-muted">
            Esto reduce la deuda sin contarse como gasto.
            {suggestedEnvelope ? ` Se descuenta del sobre “${suggestedEnvelope.name}”.` : ""}
          </p>
        )}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" size="lg" className="w-full" disabled={pending || !fromId || !toId}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </form>
    </Sheet>
  );
}
