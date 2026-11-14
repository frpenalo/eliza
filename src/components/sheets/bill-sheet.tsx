"use client";

import { useState } from "react";
import { createBill, updateBill } from "@/lib/actions/bills";
import type { Frequency } from "@/lib/dates";
import { centsToInput } from "@/lib/money";
import { FREQUENCY_LABEL, type Bill } from "@/lib/types";
import { AmountInput, Button, ErrorText, Field, Input, Select, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

export type Option = { id: string; name: string };

const FREQUENCIES: Frequency[] = ["monthly", "weekly", "biweekly", "yearly", "once"];

type Props = {
  today: string;
  categories: Option[];
  assetAccounts: Option[];
  liabilityAccounts: Option[];
  /** Si viene, el formulario edita esa factura. */
  bill?: Bill | null;
  onClose: () => void;
};

export function BillSheet({ open, ...props }: Props & { open: boolean }) {
  return (
    <Sheet open={open} onClose={props.onClose} title={props.bill ? "Editar factura" : "Nueva factura"}>
      {/* El formulario se monta al abrir y se desmonta al cerrar: su estado nace de las props. */}
      <BillForm key={props.bill?.id ?? "new"} {...props} />
    </Sheet>
  );
}

function BillForm({ today, categories, assetAccounts, liabilityAccounts, bill, onClose }: Props) {
  const [name, setName] = useState(bill?.name ?? "");
  const [categoryId, setCategoryId] = useState(bill?.category_id ?? categories[0]?.id ?? "");
  const [amount, setAmount] = useState(bill ? centsToInput(bill.amount_cents) : "");
  const [frequency, setFrequency] = useState<Frequency>(bill?.frequency ?? "monthly");
  const [nextDue, setNextDue] = useState(bill?.next_due ?? today);
  const [payFrom, setPayFrom] = useState(bill?.pay_from_account_id ?? assetAccounts[0]?.id ?? "");
  const [liability, setLiability] = useState(bill?.liability_account_id ?? "");

  const create = useAction(createBill, onClose);
  const update = useAction(updateBill, onClose);
  const pending = create.pending || update.pending;
  const error = create.error ?? update.error;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const common = {
          name,
          categoryId: categoryId || null,
          amount,
          frequency,
          nextDue,
          payFromAccountId: payFrom || null,
        };
        if (bill) update.run({ id: bill.id, ...common });
        else create.run({ ...common, liabilityAccountId: liability || null, autopay: false });
      }}
    >
      <Field label="Nombre">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Renta" required autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Monto">
          <AmountInput value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Field>
        <Field label="Frecuencia">
          <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
            {FREQUENCIES.map((f) => (
              <option key={f} value={f}>
                {FREQUENCY_LABEL[f]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Próximo vencimiento">
          <Input type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} required />
        </Field>
        <Field label="Categoría">
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Se paga desde">
        <Select value={payFrom} onChange={(e) => setPayFrom(e.target.value)}>
          <option value="">Sin definir</option>
          {assetAccounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
      </Field>
      {!bill && liabilityAccounts.length > 0 && (
        <Field label="Es el pago mínimo de" hint="Opcional. Si lo marcas, pagarla reduce esa deuda como transferencia.">
          <Select value={liability} onChange={(e) => setLiability(e.target.value)}>
            <option value="">No, es un gasto normal</option>
            {liabilityAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : bill ? "Guardar cambios" : "Crear factura"}
      </Button>
    </form>
  );
}
