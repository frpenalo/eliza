"use client";

import { useMemo, useState } from "react";
import { createExpense } from "@/lib/actions/transactions";
import {
  AmountInput,
  Button,
  ErrorText,
  Field,
  Input,
  Select,
  Sheet,
} from "@/components/ui";
import { useAction } from "@/components/use-action";

export type Option = { id: string; name: string };

type Props = {
  onClose: () => void;
  today: string;
  accounts: Option[];
  categories: Option[];
};

export function ExpenseSheet({ open, ...props }: Props & { open: boolean }) {
  return (
    <Sheet open={open} onClose={props.onClose} title="Nuevo gasto">
      {/* Se monta al abrir: cada apertura genera su propio id idempotente. */}
      <ExpenseForm {...props} />
    </Sheet>
  );
}

function ExpenseForm({ onClose, today, accounts, categories }: Props) {
  const id = useMemo(() => crypto.randomUUID(), []);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [payee, setPayee] = useState("");
  const [memo, setMemo] = useState("");

  const { run, pending, error } = useAction(createExpense, onClose);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({
          id,
          accountId,
          date,
          amount,
          payee,
          memo,
          categoryId: categoryId || null,
        });
      }}
    >
      <Field label="Monto">
        <AmountInput
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
          required
          className="h-14 text-2xl"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha">
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
        <Field label="Pagado con">
          <Select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Categoría">
        <Select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Dónde / a quién">
        <Input
          value={payee}
          onChange={(e) => setPayee(e.target.value)}
          placeholder="Walmart"
        />
      </Field>
      <Field label="Nota (opcional)">
        <Input value={memo} onChange={(e) => setMemo(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Guardando…" : "Guardar gasto"}
      </Button>
    </form>
  );
}
