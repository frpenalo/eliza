"use client";

import { ArrowLeftRight, ChevronLeft, ChevronRight, Minus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteTransaction } from "@/lib/actions/transactions";
import { addDays, formatLong, formatShort } from "@/lib/dates";
import { periodTotals } from "@/lib/ledger";
import type { TransactionRow } from "@/lib/types";
import { Button, Card, Empty, Input, Money, Select, cx } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { ExpenseSheet } from "@/components/sheets/expense-sheet";
import { TransferSheet, type AccountOption, type DebtEnvelopeOption } from "@/components/sheets/transfer-sheet";

type Option = { id: string; name: string };

export function Movimientos({
  today,
  weekStart,
  weekLabel,
  all,
  q,
  categoryId,
  transactions,
  accounts,
  expenseCategories,
  debtEnvelopes,
}: {
  today: string;
  weekStart: string;
  weekLabel: string;
  all: boolean;
  q: string;
  categoryId: string;
  transactions: TransactionRow[];
  accounts: AccountOption[];
  expenseCategories: Option[];
  debtEnvelopes: DebtEnvelopeOption[];
}) {
  const router = useRouter();
  const [sheet, setSheet] = useState<"gasto" | "transferencia" | null>(null);
  const [search, setSearch] = useState(q);
  const del = useAction(deleteTransaction);

  const totals = periodTotals(transactions);
  const grouped = groupByDate(transactions);

  function navigate(params: Record<string, string | undefined>) {
    const sp = new URLSearchParams();
    const merged = { semana: all ? undefined : weekStart, q, cat: categoryId, todo: all ? "1" : undefined, ...params };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    router.push(`/movimientos?${sp.toString()}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Movimientos</h1>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setSheet("transferencia")} disabled={accounts.length < 2}>
            <ArrowLeftRight size={16} /> Transferir
          </Button>
          <Button size="sm" onClick={() => setSheet("gasto")} disabled={accounts.length === 0}>
            <Minus size={16} /> Gasto
          </Button>
        </div>
      </div>

      <Card className="space-y-3">
        {!all ? (
          <div className="flex items-center justify-between">
            <button className="rounded-full p-2 hover:bg-bg" aria-label="Semana anterior" onClick={() => navigate({ semana: addDays(weekStart, -7) })}>
              <ChevronLeft size={18} />
            </button>
            <div className="text-center">
              <p className="text-sm font-medium">{weekLabel}</p>
              <p className="text-xs text-muted">
                <Money cents={totals.incomeCents} tone="good" signed /> · <Money cents={-totals.expenseCents} />
              </p>
            </div>
            <button
              className="rounded-full p-2 hover:bg-bg disabled:opacity-30"
              aria-label="Semana siguiente"
              disabled={addDays(weekStart, 7) > today}
              onClick={() => navigate({ semana: addDays(weekStart, 7) })}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        ) : (
          <p className="text-center text-sm font-medium">Todos los movimientos</p>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ q: search || undefined });
          }}
        >
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar" className="pl-9" />
          </div>
          <Select value={categoryId} onChange={(e) => navigate({ cat: e.target.value || undefined })} className="w-36">
            <option value="">Todas</option>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </form>
        <div className="flex justify-between text-xs">
          <button className="text-accent" onClick={() => navigate({ todo: all ? undefined : "1", semana: undefined })}>
            {all ? "Ver por semana" : "Ver todos"}
          </button>
          {(q || categoryId) && (
            <Link href="/movimientos" className="text-muted">
              Limpiar filtros
            </Link>
          )}
        </div>
      </Card>

      {transactions.length === 0 ? (
        <Empty>Sin movimientos con estos filtros.</Empty>
      ) : (
        grouped.map(([date, rows]) => (
          <section key={date}>
            <p className="mb-1 px-1 text-xs font-medium text-muted">{formatLong(date)}</p>
            <Card className="divide-y divide-line p-0">
              {rows.map((t) => {
                const isTransfer = t.transfer_id !== null;
                const positive = t.amount_cents > 0;
                return (
                  <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {isTransfer ? (
                          <span className="inline-flex items-center gap-1">
                            <ArrowLeftRight size={14} className="text-muted" /> {positive ? "Entra a" : "Sale de"} {t.account?.name}
                          </span>
                        ) : (
                          t.payee || t.category?.name || "Movimiento"
                        )}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {isTransfer ? t.memo || "Transferencia" : [t.category?.name, t.account?.name, t.memo].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <Money
                      cents={t.amount_cents}
                      signed
                      tone={isTransfer ? "muted" : positive ? "good" : "default"}
                      className={cx("font-semibold", isTransfer && "text-sm")}
                    />
                    <button
                      className="rounded-full p-2 text-muted hover:bg-bg hover:text-bad disabled:opacity-40"
                      aria-label="Borrar movimiento"
                      disabled={del.pending}
                      onClick={() => {
                        const what = isTransfer ? "esta transferencia (las dos patas)" : `“${t.payee || t.category?.name || "este movimiento"}” del ${formatShort(t.date)}`;
                        if (confirm(`¿Borrar ${what}?`)) del.run({ id: t.id });
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </Card>
          </section>
        ))
      )}
      {del.error && <p className="text-sm text-bad">{del.error}</p>}

      <ExpenseSheet
        open={sheet === "gasto"}
        onClose={() => setSheet(null)}
        today={today}
        accounts={accounts.map((a) => ({ id: a.id, name: a.name }))}
        categories={expenseCategories}
      />
      <TransferSheet
        open={sheet === "transferencia"}
        onClose={() => setSheet(null)}
        today={today}
        accounts={accounts}
        debtEnvelopes={debtEnvelopes}
      />
    </div>
  );
}

function groupByDate(rows: TransactionRow[]): [string, TransactionRow[]][] {
  const map = new Map<string, TransactionRow[]>();
  for (const r of rows) {
    const list = map.get(r.date) ?? [];
    list.push(r);
    map.set(r.date, list);
  }
  return [...map.entries()];
}
