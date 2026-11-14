"use client";

import { AlertTriangle, Check, ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { confirmIncome } from "@/lib/actions/transactions";
import { formatShort } from "@/lib/dates";
import { allocate, type AllocateInput, type AllocationLine, type Tier } from "@/lib/engine/allocate";
import { centsToInput, parseAmountToCents } from "@/lib/money";
import { AmountInput, Button, Card, ErrorText, Field, Input, Money, Select } from "@/components/ui";
import { useAction } from "@/components/use-action";

const TIER_LABEL: Record<Tier, string> = {
  1: "Vivienda y servicios",
  2: "Deudas y compromisos",
  3: "Gasto de la semana",
  4: "Ahorro",
};

type Option = { id: string; name: string };

export function CobreFlow({
  today,
  accounts,
  incomeCategories,
  base,
}: {
  today: string;
  accounts: Option[];
  incomeCategories: Option[];
  base: Omit<AllocateInput, "incomeCents">;
}) {
  const router = useRouter();
  const incomeId = useMemo(() => crypto.randomUUID(), []);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(incomeCategories[0]?.id ?? "");
  const [payee, setPayee] = useState("");
  const [step, setStep] = useState<"form" | "review">("form");
  const [edits, setEdits] = useState<Record<string, string>>({});

  const incomeCents = parseAmountToCents(amount);
  const valid = incomeCents !== null && incomeCents > 0;

  const proposal = useMemo(() => {
    if (!valid) return null;
    return allocate({ ...base, date, incomeCents: incomeCents! });
  }, [base, date, incomeCents, valid]);

  const finalLines = useMemo(() => {
    if (!proposal) return [];
    return proposal.lines.map((l) => {
      const raw = edits[l.envelopeId];
      const edited = raw === undefined ? l.allocatedCents : (parseAmountToCents(raw) ?? 0);
      return { ...l, finalCents: Math.max(0, edited) };
    });
  }, [proposal, edits]);

  const totalFinal = finalLines.reduce((s, l) => s + l.finalCents, 0);
  const freeFinal = (incomeCents ?? 0) - totalFinal;

  const { run, pending, error } = useAction(confirmIncome, () => router.push("/inicio"));

  function confirm() {
    if (!valid) return;
    run({
      id: incomeId,
      accountId,
      date,
      amountCents: incomeCents!,
      payee,
      categoryId: categoryId || null,
      allocations: finalLines.map((l) => ({ envelopeId: l.envelopeId, amountCents: l.finalCents })),
    });
  }

  if (step === "form") {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold">Cobré</h1>
          <p className="text-sm text-muted">Registra el cobro y Eliza te propone cuánto reservar.</p>
        </div>
        <Card className="space-y-4">
          <Field label="¿Cuánto entró?">
            <AmountInput
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
              className="h-14 text-2xl"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="A la cuenta">
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fuente">
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {incomeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="De quién (opcional)">
              <Input value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Nómina" />
            </Field>
          </div>
        </Card>
        <Button size="lg" className="w-full" disabled={!valid} onClick={() => setStep("review")}>
          Ver reparto
        </Button>
      </div>
    );
  }

  const grouped = groupByTier(finalLines);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <button onClick={() => setStep("form")} className="rounded-full p-2 text-muted hover:bg-card" aria-label="Volver">
          <ChevronLeft size={20} />
        </button>
        <div>
          <h1 className="text-xl font-semibold">
            Reparto de <Money cents={incomeCents ?? 0} />
          </h1>
          <p className="text-sm text-muted">Ajusta lo que quieras y confirma. Nada se guarda hasta confirmar.</p>
        </div>
      </div>

      {proposal && proposal.deficits.length > 0 && (
        <Card className="border-warn/40">
          <p className="flex items-center gap-2 font-medium text-warn">
            <AlertTriangle size={16} /> No alcanza para todo
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {proposal.deficits.map((d) => (
              <li key={d.envelopeId} className="flex justify-between">
                <span>
                  {d.name}
                  {d.dueDate ? ` · ${d.officialDueDate ? "movida al " : ""}${formatShort(d.dueDate)}` : ""}
                  {d.atRisk && <span className="ml-2 font-medium text-bad">en riesgo</span>}
                </span>
                <span className="text-muted">
                  faltan <Money cents={d.missingCents} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {grouped.map(([tier, lines]) => (
        <section key={tier}>
          <p className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted uppercase">{TIER_LABEL[tier]}</p>
          <Card className="divide-y divide-line p-0">
            {lines.map((l) => (
              <div key={l.envelopeId} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{l.name}</p>
                  <p className="text-xs text-muted">
                    {l.officialDueDate && l.dueDate
                      ? `Vencimiento ${formatShort(l.officialDueDate)} · la pagas el ${formatShort(l.dueDate)}`
                      : l.dueDate
                        ? `Vence ${formatShort(l.dueDate)}`
                        : "Esta semana"}
                    {l.paydaysLeft && l.paydaysLeft > 1 ? ` · ${l.paydaysLeft} cobros` : ""}
                    {" · pide "}
                    <Money cents={l.askedCents} />
                  </p>
                </div>
                <div className="w-28">
                  <AmountInput
                    aria-label={`Reservar para ${l.name}`}
                    value={edits[l.envelopeId] ?? centsToInput(l.allocatedCents)}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [l.envelopeId]: e.target.value }))}
                    className="h-10 text-right"
                  />
                </div>
              </div>
            ))}
          </Card>
        </section>
      ))}

      {finalLines.length === 0 && (
        <Card>
          <p className="text-sm text-muted">No hay facturas ni sobres que pidan dinero. Todo el cobro queda libre.</p>
        </Card>
      )}

      <Card className="flex items-center justify-between bg-gradient-to-br from-card to-accent/5">
        <div>
          <p className="text-xs text-muted">Reservado</p>
          <p className="font-semibold">
            <Money cents={totalFinal} />
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">Libre</p>
          <p className="text-2xl font-semibold">
            <Money cents={freeFinal} tone={freeFinal < 0 ? "bad" : "default"} />
          </p>
        </div>
      </Card>

      <ErrorText>{error}</ErrorText>
      {freeFinal < 0 && <ErrorText>Las reservas superan el cobro. Baja alguna cantidad.</ErrorText>}
      <Button size="lg" className="w-full" disabled={pending || freeFinal < 0} onClick={confirm}>
        <Check size={18} /> {pending ? "Guardando…" : "Confirmar cobro"}
      </Button>
    </div>
  );
}

function groupByTier<T extends AllocationLine>(lines: T[]): [Tier, T[]][] {
  const map = new Map<Tier, T[]>();
  for (const l of lines) {
    const list = map.get(l.tier) ?? [];
    list.push(l);
    map.set(l.tier, list);
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]);
}
