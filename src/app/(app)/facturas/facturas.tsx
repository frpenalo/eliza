"use client";

import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deactivateBill } from "@/lib/actions/bills";
import { daysLate } from "@/lib/credit";
import { daysBetween, formatShort } from "@/lib/dates";
import { payByDate } from "@/lib/ledger";
import { FREQUENCY_LABEL, type Bill, type OccurrenceWithBill } from "@/lib/types";
import { Button, Card, Empty, Money, Pill, SectionTitle } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { BillSheet } from "@/components/sheets/bill-sheet";
import { MoveSheet } from "@/components/sheets/move-sheet";
import { PaySheet } from "@/components/sheets/pay-sheet";

type Option = { id: string; name: string };

export function Facturas({
  today,
  pending,
  paid,
  fundsByBill,
  assetAccounts,
  liabilityAccounts,
  expenseCategories,
}: {
  today: string;
  pending: OccurrenceWithBill[];
  paid: OccurrenceWithBill[];
  fundsByBill: Record<string, number>;
  assetAccounts: Option[];
  liabilityAccounts: Option[];
  expenseCategories: Option[];
}) {
  const [billSheet, setBillSheet] = useState<{ open: boolean; bill: Bill | null }>({ open: false, bill: null });
  const [paying, setPaying] = useState<OccurrenceWithBill | null>(null);
  const [moving, setMoving] = useState<OccurrenceWithBill | null>(null);
  const remove = useAction(deactivateBill);

  const overdue = pending.filter((o) => payByDate(o) < today);
  const upcoming = pending.filter((o) => payByDate(o) >= today);

  function Row({ o, tone }: { o: OccurrenceWithBill; tone: "bad" | "default" }) {
    const funds = fundsByBill[o.bill_id] ?? 0;
    const covered = Math.min(Math.max(funds, 0), o.amount_cents);
    const pct = o.amount_cents > 0 ? Math.round((covered / o.amount_cents) * 100) : 0;
    const days = daysBetween(today, payByDate(o));
    const dueVerb = o.due_date < today ? "Venció" : "Vence";
    const late = daysLate(o.due_date, today);
    return (
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{o.bill.name}</p>
            <p className="text-xs text-muted">
              {o.pay_by ? (
                <>
                  <span className={o.due_date < today ? "text-warn" : undefined}>
                    {dueVerb} {formatShort(o.due_date)}
                  </span>
                  {" · "}
                  {tone === "bad" ? (
                    <span className="text-bad">ibas a pagarla el {formatShort(o.pay_by)}</span>
                  ) : days === 0 ? (
                    <span className="text-warn">la pagas hoy</span>
                  ) : (
                    `la pagas el ${formatShort(o.pay_by)} · en ${days} día${days === 1 ? "" : "s"}`
                  )}
                </>
              ) : tone === "bad" ? (
                <span className="text-bad">Venció {formatShort(o.due_date)}</span>
              ) : days === 0 ? (
                <span className="text-warn">Vence hoy</span>
              ) : (
                `Vence ${formatShort(o.due_date)} · en ${days} día${days === 1 ? "" : "s"}`
              )}
              {" · "}
              {FREQUENCY_LABEL[o.bill.frequency]}
              {o.bill.liability_account_id ? " · deuda" : ""}
              {o.bill.liability_account_id && late > 0 ? (
                <span className="text-bad">
                  {" · "}
                  {late} día{late === 1 ? "" : "s"} de atraso, a los 30 se reporta
                </span>
              ) : null}
            </p>
          </div>
          <Money cents={o.amount_cents} tone={tone} className="font-semibold" />
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <div className={pct >= 100 ? "h-full bg-good" : "h-full bg-accent"} style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs text-muted">
            {pct >= 100 ? <Pill tone="good">Reservado</Pill> : <>reservado <Money cents={covered} /></>}
          </span>
        </div>
        <div className="mt-2 flex gap-2">
          <Button size="sm" onClick={() => setPaying(o)} disabled={assetAccounts.length === 0}>
            Pagar
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setMoving(o)}>
            <CalendarClock size={14} /> Mover
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setBillSheet({ open: true, bill: o.bill })} aria-label="Editar">
            <Pencil size={14} />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-muted"
            aria-label="Dar de baja"
            disabled={remove.pending}
            onClick={() => {
              if (confirm(`¿Dar de baja “${o.bill.name}”? Lo reservado para ella vuelve a Libre.`)) remove.run({ id: o.bill_id });
            }}
          >
            <Trash2 size={14} />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Facturas</h1>
        <Button size="sm" onClick={() => setBillSheet({ open: true, bill: null })}>
          <Plus size={16} /> Nueva
        </Button>
      </div>

      {overdue.length > 0 && (
        <section>
          <SectionTitle>Vencidas</SectionTitle>
          <Card className="divide-y divide-line border-bad/40 p-0">
            {overdue.map((o) => (
              <Row key={o.id} o={o} tone="bad" />
            ))}
          </Card>
        </section>
      )}

      <section>
        <SectionTitle>Próximas</SectionTitle>
        {upcoming.length === 0 ? (
          <Empty>No hay facturas pendientes. Crea la renta, los servicios y los mínimos de tus tarjetas.</Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {upcoming.map((o) => (
              <Row key={o.id} o={o} tone="default" />
            ))}
          </Card>
        )}
      </section>

      {paid.length > 0 && (
        <section>
          <SectionTitle>Pagadas recientemente</SectionTitle>
          <Card className="divide-y divide-line p-0">
            {paid.map((o) => (
              <div key={o.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium">{o.bill.name}</p>
                  <p className="text-xs text-muted">Pagada {o.paid_at ? formatShort(o.paid_at) : ""}</p>
                </div>
                <Money cents={o.amount_cents} tone="muted" />
              </div>
            ))}
          </Card>
        </section>
      )}
      {remove.error && <p className="text-sm text-bad">{remove.error}</p>}

      <BillSheet
        open={billSheet.open}
        onClose={() => setBillSheet({ open: false, bill: null })}
        today={today}
        categories={expenseCategories}
        assetAccounts={assetAccounts}
        liabilityAccounts={liabilityAccounts}
        bill={billSheet.bill}
      />
      <PaySheet occurrence={paying} onClose={() => setPaying(null)} today={today} assetAccounts={assetAccounts} />
      <MoveSheet occurrence={moving} onClose={() => setMoving(null)} today={today} />
    </div>
  );
}
