"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteCreditScore } from "@/lib/actions/credit";
import { REPORTABLE_LATE_DAYS, utilizationBand, type CardStatus, type PayoffStep } from "@/lib/credit";
import { formatShort } from "@/lib/dates";
import type { CreditScore } from "@/lib/types";
import { Button, Card, Empty, Money, Pill, SectionTitle, cx } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { CreditSheet } from "@/components/sheets/credit-sheet";
import { ScoreSheet } from "@/components/sheets/score-sheet";

export interface LateBill {
  id: string;
  name: string;
  dueDate: string;
  payBy: string | null;
  amountCents: number;
  daysLate: number;
  reportableOn: string;
}

const TONE_TEXT = { good: "text-good", warn: "text-warn", bad: "text-bad" } as const;

function pct(bps: number): string {
  return `${Math.round(bps / 100)} %`;
}

export function Credito({
  today,
  cards,
  totalBps,
  freeCents,
  plan,
  late,
  scores,
}: {
  today: string;
  cards: CardStatus[];
  totalBps: number | null;
  freeCents: number;
  plan: PayoffStep[];
  late: LateBill[];
  scores: CreditScore[] | null;
}) {
  const [editing, setEditing] = useState<CardStatus | null>(null);
  const [addingScore, setAddingScore] = useState(false);
  const removeScore = useAction(deleteCreditScore);

  const withLimit = cards.filter((c) => c.limitCents);
  const missingLimit = cards.length - withLimit.length;
  const missingStatement = cards.filter((c) => !c.statementDay).length;
  const owed = withLimit.reduce((s, c) => s + Math.max(0, c.owedCents), 0);
  const limit = withLimit.reduce((s, c) => s + (c.limitCents ?? 0), 0);

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">Crédito</h1>

      <Card className="bg-gradient-to-br from-card to-accent/5">
        <p className="text-xs font-medium tracking-wide text-muted uppercase">Utilización total</p>
        {totalBps === null ? (
          <p className="mt-1 text-sm text-muted">
            {cards.length === 0
              ? "No hay tarjetas de crédito registradas."
              : "Agrega el límite de tus tarjetas para calcularla."}
          </p>
        ) : (
          <>
            <p className={cx("mt-1 text-4xl font-semibold", TONE_TEXT[utilizationBand(totalBps)])}>{pct(totalBps)}</p>
            <p className="mt-1 text-sm text-muted">
              Debes <Money cents={owed} /> de <Money cents={limit} /> de límite. Por debajo de 30 % ayuda al puntaje.
            </p>
          </>
        )}
        {missingLimit > 0 && (
          <p className="mt-3 text-sm text-warn">
            {missingLimit === 1 ? "Falta el límite de 1 tarjeta" : `Faltan los límites de ${missingLimit} tarjetas`}; no entran en
            el cálculo.
          </p>
        )}
        <p className="mt-3 text-xs text-muted">
          Se calcula con el saldo de hoy. El buró ve el saldo del día de corte de cada tarjeta.
        </p>
      </Card>

      {late.length > 0 && (
        <section>
          <SectionTitle>Atrasos</SectionTitle>
          <Card className="divide-y divide-line border-bad/40 p-0">
            {late.map((l) => (
              <div key={l.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate font-medium">{l.name}</p>
                  <Money cents={l.amountCents} tone="bad" className="font-semibold" />
                </div>
                <p className="mt-1 text-xs text-bad">
                  Venció el {formatShort(l.dueDate)} · {l.daysLate} día{l.daysLate === 1 ? "" : "s"} de atraso
                </p>
                <p className="text-xs text-muted">
                  {l.daysLate >= REPORTABLE_LATE_DAYS
                    ? `Ya pasó los ${REPORTABLE_LATE_DAYS} días: el acreedor puede haberlo reportado al buró.`
                    : `Se puede reportar al buró desde el ${formatShort(l.reportableOn)}.`}
                  {l.payBy ? ` Planeas pagarla el ${formatShort(l.payBy)}.` : ""}
                </p>
              </div>
            ))}
          </Card>
        </section>
      )}

      <section>
        <SectionTitle>Tarjetas</SectionTitle>
        {cards.length === 0 ? (
          <Empty>Crea tus tarjetas en Cuentas para ver su utilización.</Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {cards.map((c) => (
              <div key={c.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="text-xs text-muted">
                      Debes <Money cents={Math.max(0, c.owedCents)} />
                      {c.limitCents ? (
                        <>
                          {" de "}
                          <Money cents={c.limitCents} />
                        </>
                      ) : (
                        " · sin límite registrado"
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.utilizationBps !== null && <Pill tone={utilizationBand(c.utilizationBps)}>{pct(c.utilizationBps)}</Pill>}
                    <Button size="sm" variant="secondary" onClick={() => setEditing(c)} aria-label={`Editar datos de crédito de ${c.name}`}>
                      <Pencil size={14} />
                    </Button>
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {c.statementDay && c.nextStatement
                    ? `Corte el día ${c.statementDay} · próximo ${formatShort(c.nextStatement)}`
                    : "Sin día de corte"}
                </p>
                {c.payToTargetCents !== null && c.payToTargetCents > 0 && (
                  <p className="mt-1 text-xs text-warn">
                    Para reportar 29 % o menos, paga <Money cents={c.payToTargetCents} />
                    {c.nextStatement ? ` antes del ${formatShort(c.nextStatement)}` : " antes del corte"}.
                  </p>
                )}
              </div>
            ))}
          </Card>
        )}
        {missingStatement > 0 && cards.length > 0 && (
          <p className="mt-2 px-1 text-xs text-muted">
            {missingStatement === 1 ? "A 1 tarjeta le falta" : `A ${missingStatement} tarjetas les falta`} el día de corte. Tócale el
            lápiz para agregarlo.
          </p>
        )}
      </section>

      <section>
        <SectionTitle>Si te sobra dinero</SectionTitle>
        {plan.length === 0 ? (
          <Empty>
            {freeCents <= 0
              ? "Ahora no hay dinero libre para adelantar pagos."
              : withLimit.length === 0
                ? "Agrega los límites de tus tarjetas para ver por dónde empezar."
                : "Todas tus tarjetas con límite están en 29 % o menos."}
          </Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {plan.map((p, i) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {i + 1}. {p.name}
                  </p>
                  <p className="text-xs text-muted">Quedaría en {pct(p.utilizationAfterBps)}</p>
                </div>
                <Money cents={p.payCents} className="font-semibold" />
              </div>
            ))}
            <p className="px-4 py-3 text-xs text-muted">
              Reparte tu dinero libre (<Money cents={Math.max(0, freeCents)} />) empezando por la tarjeta más cargada. Es el orden que más
              baja la utilización, no el que más ahorra en intereses.
            </p>
          </Card>
        )}
      </section>

      <section>
        <SectionTitle
          action={
            scores !== null ? (
              <Button size="sm" variant="secondary" onClick={() => setAddingScore(true)}>
                <Plus size={14} /> Anotar
              </Button>
            ) : undefined
          }
        >
          Puntaje
        </SectionTitle>
        {scores === null ? (
          <Empty>Falta correr en Supabase el SQL de la sección Crédito para guardar tu historial de puntaje.</Empty>
        ) : scores.length === 0 ? (
          <Empty>Anota tu puntaje cada mes, siempre de la misma fuente, para ver la tendencia.</Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {scores.map((s, i) => {
              const prev = scores[i + 1];
              const delta = prev ? s.score - prev.score : null;
              return (
                <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {s.score}
                      {delta !== null && delta !== 0 && (
                        <span className={cx("ml-2 text-xs", delta > 0 ? "text-good" : "text-bad")}>
                          {delta > 0 ? "+" : ""}
                          {delta}
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {formatShort(s.date)}
                      {s.source ? ` · ${s.source}` : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-muted"
                    aria-label="Borrar puntaje"
                    disabled={removeScore.pending}
                    onClick={() => {
                      if (confirm(`¿Borrar el puntaje ${s.score} del ${formatShort(s.date)}?`)) removeScore.run({ id: s.id });
                    }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              );
            })}
          </Card>
        )}
        {removeScore.error && <p className="mt-2 text-sm text-bad">{removeScore.error}</p>}
      </section>

      <CreditSheet card={editing} onClose={() => setEditing(null)} />
      <ScoreSheet open={addingScore} onClose={() => setAddingScore(false)} today={today} />
    </div>
  );
}
