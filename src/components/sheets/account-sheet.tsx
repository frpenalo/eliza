"use client";

import { useState } from "react";
import { createAccount } from "@/lib/actions/accounts";
import { isAsset, type AccountType } from "@/lib/ledger";
import { ACCOUNT_TYPE_LABEL } from "@/lib/types";
import { AmountInput, Button, ErrorText, Field, Input, Select, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

const TYPES: AccountType[] = ["checking", "savings", "cash", "credit_card", "loan"];

export function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [type, setType] = useState<AccountType>("checking");
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [aprPct, setAprPct] = useState("");
  const [minPayment, setMinPayment] = useState("");
  const [dueDay, setDueDay] = useState("");

  const liability = !isAsset(type);

  const { run, pending, error } = useAction(createAccount, () => {
    setName("");
    setInstitution("");
    setOpeningBalance("");
    setCreditLimit("");
    setAprPct("");
    setMinPayment("");
    setDueDay("");
    onClose();
  });

  return (
    <Sheet open={open} onClose={onClose} title="Nueva cuenta">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run({ name, type, institution, openingBalance, creditLimit, aprPct, minPayment, dueDay });
        }}
      >
        <Field label="Tipo">
          <Select value={type} onChange={(e) => setType(e.target.value as AccountType)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {ACCOUNT_TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={liability ? "Capital One" : "Cheques"} required autoFocus />
          </Field>
          <Field label="Institución (opcional)">
            <Input value={institution} onChange={(e) => setInstitution(e.target.value)} />
          </Field>
        </div>
        <Field label={liability ? "Lo que debes hoy" : "Saldo actual"} hint={liability ? "Se registra como deuda." : "Lo que muestra el banco ahora."}>
          <AmountInput value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} />
        </Field>
        {liability && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {type === "credit_card" && (
                <Field label="Límite de crédito">
                  <AmountInput value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
                </Field>
              )}
              <Field label="Tasa anual %">
                <Input inputMode="decimal" value={aprPct} onChange={(e) => setAprPct(e.target.value)} placeholder="24.99" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Pago mínimo">
                <AmountInput value={minPayment} onChange={(e) => setMinPayment(e.target.value)} />
              </Field>
              <Field label="Día de vencimiento">
                <Input inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value)} placeholder="25" />
              </Field>
            </div>
            <p className="text-xs text-muted">
              Con pago mínimo y día de vencimiento, Eliza crea la factura mensual del mínimo y la incluye en el reparto.
            </p>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Guardando…" : "Crear cuenta"}
        </Button>
      </form>
    </Sheet>
  );
}
