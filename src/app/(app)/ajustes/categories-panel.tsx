"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { archiveCategory, createCategory } from "@/lib/actions/settings";
import type { Category } from "@/lib/types";
import { Button, Card, ErrorText, Field, Input, Pill, Select } from "@/components/ui";
import { useAction } from "@/components/use-action";

const TIER_LABEL: Record<string, string> = {
  "1": "Esencial (nivel 1)",
  "2": "Deuda o compromiso (nivel 2)",
  "3": "Gasto semanal (nivel 3)",
  "": "Sin nivel",
};

function CategoryList({
  items,
  pending,
  onToggle,
}: {
  items: Category[];
  pending: boolean;
  onToggle: (c: Category) => void;
}) {
  return (
    <ul className="divide-y divide-line">
      {items.map((c) => (
        <li key={c.id} className="flex items-center justify-between py-2">
          <span className={c.archived ? "text-sm text-muted line-through" : "text-sm"}>
            {c.name}
            {c.tier ? <span className="ml-2 text-xs text-muted">nivel {c.tier}</span> : null}
          </span>
          <button className="text-xs text-accent" disabled={pending} onClick={() => onToggle(c)}>
            {c.archived ? "Restaurar" : "Archivar"}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CategoriesPanel({ categories }: { categories: Category[] }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [tier, setTier] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const create = useAction(createCategory, () => {
    setAdding(false);
    setName("");
  });
  const archive = useAction(archiveCategory);
  const toggle = (c: Category) => archive.run({ id: c.id, archived: !c.archived });

  const visible = categories.filter((c) => showArchived || !c.archived);

  return (
    <Card className="space-y-3">
      <div>
        <p className="mb-1 text-xs font-medium text-muted">Gastos</p>
        <CategoryList items={visible.filter((c) => c.kind === "expense")} pending={archive.pending} onToggle={toggle} />
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-muted">Ingresos</p>
        <CategoryList items={visible.filter((c) => c.kind === "income")} pending={archive.pending} onToggle={toggle} />
      </div>
      <div className="flex items-center justify-between">
        <button onClick={() => setShowArchived((v) => !v)} className="text-xs text-muted">
          {showArchived ? "Ocultar archivadas" : "Mostrar archivadas"}
        </button>
        {!adding && (
          <button onClick={() => setAdding(true)} className="flex items-center gap-1 text-sm text-accent">
            <Plus size={14} /> Nueva categoría
          </button>
        )}
      </div>
      {archive.error && <ErrorText>{archive.error}</ErrorText>}
      {adding && (
        <form
          className="space-y-3 border-t border-line pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            create.run({ name, kind, tier: tier === "" ? null : (Number(tier) as 1 | 2 | 3) });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nombre">
              <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </Field>
            <Field label="Tipo">
              <Select value={kind} onChange={(e) => setKind(e.target.value as "expense" | "income")}>
                <option value="expense">Gasto</option>
                <option value="income">Ingreso</option>
              </Select>
            </Field>
          </div>
          {kind === "expense" && (
            <Field label="Nivel en el reparto" hint="Define qué tan arriba entra cuando el dinero no alcanza.">
              <Select value={tier} onChange={(e) => setTier(e.target.value)}>
                {Object.entries(TIER_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <ErrorText>{create.error}</ErrorText>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={create.pending}>
              Crear
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
      <p className="text-xs text-muted">
        <Pill tone="muted">Nivel 1</Pill> vivienda y servicios · <Pill tone="muted">Nivel 2</Pill> deudas · <Pill tone="muted">Nivel 3</Pill>{" "}
        gasto semanal
      </p>
    </Card>
  );
}
