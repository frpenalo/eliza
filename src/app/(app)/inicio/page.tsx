import { Suspense } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { totalUtilizationBps, utilizationBand } from "@/lib/credit";
import { requireSpace } from "@/lib/dal";
import { formatRange, formatShort, todayISO } from "@/lib/dates";
import { payByDate } from "@/lib/ledger";
import { getSummary } from "@/lib/queries";
import { Card, Empty, LinkButton, Money, Pill, SectionTitle } from "@/components/ui";
import Loading from "../loading";

export const metadata = { title: "Inicio" };

async function InicioContent() {
  const { supabase, space } = await requireSpace();
  const today = todayISO();
  const s = await getSummary(supabase, space.id, today);
  const noAccounts = s.accounts.length === 0;
  const creditCards = s.accounts.filter((a) => a.type === "credit_card");
  const utilBps = totalUtilizationBps(
    creditCards.map((a) => ({
      id: a.id,
      name: a.name,
      owedCents: -a.balance_cents,
      limitCents: a.credit_limit_cents,
      statementDay: a.statement_day ?? null,
    })),
  );
  const utilTone = { good: "text-good", warn: "text-warn", bad: "text-bad" } as const;

  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-card to-accent/5">
        <p className="text-xs font-medium tracking-wide text-muted uppercase">Libre para gastar</p>
        <p className="mt-1 text-4xl font-semibold">
          <Money cents={s.freeCents} tone={s.freeCents < 0 ? "bad" : "default"} />
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-muted">En cuentas</p>
            <p className="font-medium">
              <Money cents={s.inAccountsCents} />
            </p>
          </div>
          <div>
            <p className="text-muted">Reservado</p>
            <p className="font-medium">
              <Money cents={s.reservedCents} />
            </p>
          </div>
        </div>
        {s.freeCents < 0 && (
          <p className="mt-3 flex items-start gap-2 text-sm text-bad">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            Lo reservado supera lo que hay en cuentas. Revisa los sobres o registra el cobro pendiente.
          </p>
        )}
      </Card>

      {noAccounts && (
        <Card>
          <p className="font-medium">Todavía no hay cuentas.</p>
          <p className="mt-1 text-sm text-muted">Crea tu cuenta de cheques y tus tarjetas para empezar a registrar.</p>
          <LinkButton href="/cuentas" className="mt-3">
            Ir a Cuentas <ArrowRight size={16} />
          </LinkButton>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs text-muted">Deuda total</p>
          <p className="mt-1 text-xl font-semibold">
            <Money cents={s.debtCents} tone={s.debtCents > 0 ? "bad" : "default"} />
          </p>
        </Card>
        <Card>
          <p className="text-xs text-muted">Semana {formatRange(s.weekStart, s.weekEnd)}</p>
          <p className="mt-1 text-sm">
            <span className="text-muted">Entró </span>
            <Money cents={s.weekIncomeCents} tone="good" className="font-medium" />
          </p>
          <p className="text-sm">
            <span className="text-muted">Salió </span>
            <Money cents={s.weekExpenseCents} className="font-medium" />
          </p>
        </Card>
      </div>

      {creditCards.length > 0 && (
        <Link href="/credito" className="block">
          <Card className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted">Utilización de crédito</p>
              {utilBps === null ? (
                <p className="mt-1 text-sm text-muted">Agrega los límites de tus tarjetas</p>
              ) : (
                <p className={`mt-1 text-xl font-semibold ${utilTone[utilizationBand(utilBps)]}`}>{Math.round(utilBps / 100)} %</p>
              )}
            </div>
            <ArrowRight size={16} className="text-muted" />
          </Card>
        </Link>
      )}

      {(s.overdue.length > 0 || s.negativeEnvelopes.length > 0) && (
        <section>
          <SectionTitle>Atención</SectionTitle>
          <div className="space-y-2">
            {s.overdue.map((o) => (
              <Link key={o.id} href="/facturas" className="block">
                <Card className="flex items-center justify-between border-bad/40">
                  <div>
                    <p className="font-medium">{o.bill.name}</p>
                    <p className="text-xs text-bad">
                      Venció el {formatShort(o.due_date)}
                      {o.pay_by ? ` · ibas a pagarla el ${formatShort(o.pay_by)}` : ""}
                    </p>
                  </div>
                  <Money cents={o.amount_cents} tone="bad" className="font-semibold" />
                </Card>
              </Link>
            ))}
            {s.negativeEnvelopes.map((e) => (
              <Card key={e.id} className="flex items-center justify-between border-warn/40">
                <div>
                  <p className="font-medium">{e.name}</p>
                  <p className="text-xs text-warn">Este sobre está en negativo y se come del libre</p>
                </div>
                <Money cents={e.funds_cents} tone="warn" className="font-semibold" />
              </Card>
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionTitle
          action={
            <Link href="/facturas" className="text-xs font-medium text-accent">
              Ver todas
            </Link>
          }
        >
          Próximos 14 días
        </SectionTitle>
        {s.upcoming.length === 0 ? (
          <Empty>Nada vence en las próximas dos semanas.</Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {s.upcoming.map((o) => {
              const env = s.envelopes.find((e) => e.bill_id === o.bill_id);
              const funded = env ? Math.min(env.funds_cents, o.amount_cents) : 0;
              const ok = funded >= o.amount_cents;
              return (
                <div key={o.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="font-medium">{o.bill.name}</p>
                    <p className="text-xs text-muted">
                      {o.pay_by
                        ? `${o.due_date < today ? "Venció" : "Vence"} ${formatShort(o.due_date)} · la pagas el ${formatShort(payByDate(o))}`
                        : formatShort(o.due_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <Money cents={o.amount_cents} className="font-semibold" />
                    <p className="text-xs">
                      {ok ? (
                        <Pill tone="good">Reservado</Pill>
                      ) : (
                        <span className="text-muted">
                          Reservado <Money cents={funded} />
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </section>

      <section>
        <SectionTitle
          action={
            <Link href="/ajustes" className="text-xs font-medium text-accent">
              Metas
            </Link>
          }
        >
          Sobres
        </SectionTitle>
        {s.envelopes.length === 0 ? (
          <Empty>Sin sobres todavía.</Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {s.envelopes.map((e) => (
              <div key={e.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium">{e.name}</p>
                  <p className="text-xs text-muted">
                    {e.kind === "bill" ? "Factura" : e.kind === "savings" ? "Ahorro" : "Gasto semanal"}
                    {e.kind === "spending" && e.weekly_target_cents ? (
                      <>
                        {" · meta "}
                        <Money cents={e.weekly_target_cents} />
                      </>
                    ) : null}
                  </p>
                </div>
                <Money cents={e.funds_cents} tone={e.funds_cents < 0 ? "bad" : "default"} className="font-semibold" />
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

export default function InicioPage() {
  return (
    <Suspense fallback={<Loading />}>
      <InicioContent />
    </Suspense>
  );
}
