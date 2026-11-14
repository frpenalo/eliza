"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { createSpendingEnvelope, updateEnvelopeTargets } from "@/lib/actions/settings";
import { centsToInput } from "@/lib/money";
import type { EnvelopeWithFunds } from "@/lib/types";
import { AmountInput, Button, Card, ErrorText, Field, Input, Money, Select } from "@/components/ui";
import { useAction } from "@/components/use-action";

type Option = { id: string; name: string };

/** Metas semanales de gasto variable y del ahorro. Reutilizado en Ajustes y en la configuración inicial. */
export function EnvelopesPanel({
  envelopes,
  expenseCategories,
  onSaved,
}: {
  envelopes: EnvelopeWithFunds[];
  expenseCategories: Option[];
  onSaved?: () => void;
}) {
  const spending = envelopes.filter((e) => e.kind === "spending");
  const savings = envelopes.find((e) => e.kind === "savings") ?? null;

  const [targets, setTargets] = useState<Record<string, string>>(() =>
    Object.fromEntries(envelopes.map((e) => [e.id, e.weekly_target_cents ? centsToInput(e.weekly_target_cents) : ""])),
  );
  const [pct, setPct] = useState(savings?.savings_pct_bps ? String(savings.savings_pct_bps / 100) : "");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCat, setNewCat] = useState(expenseCategories[0]?.id ?? "");
  const [newTarget, setNewTarget] = useState("");

  const save = useAction(updateEnvelopeTargets, onSaved);
  const add = useAction(createSpendingEnvelope, () => {
    setAdding(false);
    setNewName("");
    setNewTarget("");
  });

  return (
    <Card className="space-y-4">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.run([
            ...spending.map((s) => ({ id: s.id, weeklyTarget: targets[s.id] ?? "" })),
            ...(savings ? [{ id: savings.id, weeklyTarget: targets[savings.id] ?? "", savingsPct: pct }] : []),
          ]);
        }}
      >
        {spending.map((s) => (
          <div key={s.id} className="flex items-center gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium">{s.name}</p>
              <p className="text-xs text-muted">
                Tiene <Money cents={s.funds_cents} />
              </p>
            </div>
            <div className="w-32">
              <AmountInput
                aria-label={`Meta semanal de ${s.name}`}
                value={targets[s.id] ?? ""}
                onChange={(e) => setTargets((p) => ({ ...p, [s.id]: e.target.value }))}
              />
            </div>
          </div>
        ))}
        {savings && (
          <div className="rounded-xl bg-bg p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{savings.name}</p>
              <p className="text-xs text-muted">
                Tiene <Money cents={savings.funds_cents} />
              </p>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <Field label="Porcentaje del cobro">
                <Input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} placeholder="10" />
              </Field>
              <Field label="O monto fijo semanal" hint="Si lo escribes, gana al porcentaje.">
                <AmountInput value={targets[savings.id] ?? ""} onChange={(e) => setTargets((p) => ({ ...p, [savings.id]: e.target.value }))} />
              </Field>
            </div>
          </div>
        )}
        <ErrorText>{save.error}</ErrorText>
        <Button type="submit" variant="secondary" className="w-full" disabled={save.pending}>
          {save.pending ? "Guardando…" : "Guardar metas"}
        </Button>
      </form>

      {adding ? (
        <form
          className="space-y-3 border-t border-line pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            add.run({ name: newName, categoryId: newCat || null, weeklyTarget: newTarget });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nombre del sobre">
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} required autoFocus />
            </Field>
            <Field label="Meta semanal">
              <AmountInput value={newTarget} onChange={(e) => setNewTarget(e.target.value)} />
            </Field>
          </div>
          <Field label="Categoría de gasto que lo descuenta">
            <Select value={newCat} onChange={(e) => setNewCat(e.target.value)}>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <ErrorText>{add.error}</ErrorText>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={add.pending}>
              Crear sobre
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <button onClick={() => setAdding(true)} className="flex items-center gap-1 text-sm text-accent">
          <Plus size={14} /> Agregar sobre de gasto
        </button>
      )}
    </Card>
  );
}
