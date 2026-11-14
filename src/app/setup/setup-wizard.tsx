"use client";

import { ArrowRight, Check, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPersonalSpace } from "@/lib/actions/setup";
import type { AccountType } from "@/lib/ledger";
import { ACCOUNT_TYPE_LABEL, FREQUENCY_LABEL, type Bill, type Category, type EnvelopeWithFunds, type Space } from "@/lib/types";
import { Button, Card, ErrorText, Field, Input, LinkButton, Money, cx } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { AccountSheet } from "@/components/sheets/account-sheet";
import { BillSheet } from "@/components/sheets/bill-sheet";
import { EnvelopesPanel } from "@/components/envelopes-panel";
import { formatShort } from "@/lib/dates";

type AccountLite = { id: string; name: string; type: AccountType; isAsset: boolean; balance_cents: number };

const STEPS = ["Espacio", "Cuentas", "Facturas", "Sobres"];

export function SetupWizard({
  step,
  today,
  space,
  accounts,
  categories,
  bills,
  envelopes,
}: {
  step: number;
  today: string;
  space: Space | null;
  accounts: AccountLite[];
  categories: Category[];
  bills: Bill[];
  envelopes: EnvelopeWithFunds[];
}) {
  const router = useRouter();
  const [name, setName] = useState("Personal");
  const [accountSheet, setAccountSheet] = useState(false);
  const [billSheet, setBillSheet] = useState(false);
  const createSpace = useAction(createPersonalSpace, () => router.push("/setup?paso=2"));

  const expenseCategories = categories.filter((c) => c.kind === "expense" && !c.archived).map((c) => ({ id: c.id, name: c.name }));
  const assetAccounts = accounts.filter((a) => a.isAsset).map((a) => ({ id: a.id, name: a.name }));
  const liabilityAccounts = accounts.filter((a) => !a.isAsset).map((a) => ({ id: a.id, name: a.name }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-accent">Eliza · configuración inicial</p>
        <h1 className="mt-1 text-2xl font-semibold">{STEPS[step - 1]}</h1>
        <ol className="mt-3 flex gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className={cx("h-1.5 flex-1 rounded-full", i + 1 <= step ? "bg-accent" : "bg-line")} />
          ))}
        </ol>
      </div>

      {step === 1 && (
        <Card className="space-y-4">
          <p className="text-sm text-muted">
            Un espacio agrupa cuentas, movimientos y facturas. Empezamos con el personal; los negocios se agregan después.
          </p>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              createSpace.run({ name });
            }}
          >
            <Field label="Nombre del espacio">
              <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </Field>
            <ErrorText>{createSpace.error}</ErrorText>
            <Button type="submit" size="lg" className="w-full" disabled={createSpace.pending}>
              {createSpace.pending ? "Creando…" : "Continuar"} <ArrowRight size={16} />
            </Button>
          </form>
        </Card>
      )}

      {step === 2 && space && (
        <>
          <Card className="space-y-3">
            <p className="text-sm text-muted">
              Agrega dónde está tu dinero (cheques, ahorros, efectivo) y lo que debes (tarjetas, préstamos). Con el pago mínimo y el
              día de vencimiento de cada tarjeta, Eliza crea sola la factura del mínimo.
            </p>
            {accounts.length > 0 && (
              <ul className="divide-y divide-line">
                {accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {a.name} <span className="text-xs text-muted">· {ACCOUNT_TYPE_LABEL[a.type]}</span>
                    </span>
                    <Money cents={a.isAsset ? a.balance_cents : -a.balance_cents} tone={a.isAsset ? "default" : "bad"} />
                  </li>
                ))}
              </ul>
            )}
            <Button variant="secondary" className="w-full" onClick={() => setAccountSheet(true)}>
              <Plus size={16} /> Agregar cuenta
            </Button>
          </Card>
          <LinkButton href="/setup?paso=3" className={cx("w-full", accounts.length === 0 && "pointer-events-none opacity-50")}>
            Continuar <ArrowRight size={16} />
          </LinkButton>
          <AccountSheet open={accountSheet} onClose={() => setAccountSheet(false)} />
        </>
      )}

      {step === 3 && space && (
        <>
          <Card className="space-y-3">
            <p className="text-sm text-muted">
              Tus compromisos fijos: renta, luz, agua, internet, seguros. Los mínimos de tarjetas ya están si los diste en el paso anterior.
            </p>
            {bills.length > 0 && (
              <ul className="divide-y divide-line">
                {bills.map((b) => (
                  <li key={b.id} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {b.name}
                      <span className="text-xs text-muted">
                        {" · "}
                        {FREQUENCY_LABEL[b.frequency]}
                        {b.next_due ? ` · ${formatShort(b.next_due)}` : ""}
                      </span>
                    </span>
                    <Money cents={b.amount_cents} />
                  </li>
                ))}
              </ul>
            )}
            <Button variant="secondary" className="w-full" onClick={() => setBillSheet(true)}>
              <Plus size={16} /> Agregar factura
            </Button>
          </Card>
          <div className="flex gap-2">
            <Link href="/setup?paso=2" className="flex h-11 items-center px-3 text-sm text-muted">
              Atrás
            </Link>
            <LinkButton href="/setup?paso=4" className="flex-1">
              Continuar <ArrowRight size={16} />
            </LinkButton>
          </div>
          <BillSheet
            open={billSheet}
            onClose={() => setBillSheet(false)}
            today={today}
            categories={expenseCategories}
            assetAccounts={assetAccounts}
            liabilityAccounts={liabilityAccounts}
          />
        </>
      )}

      {step === 4 && space && (
        <>
          <p className="text-sm text-muted">
            ¿Cuánto quieres apartar cada semana para comida y transporte, y qué porcentaje del cobro va a ahorro? Puedes cambiarlo en
            Ajustes cuando quieras.
          </p>
          <EnvelopesPanel envelopes={envelopes.filter((e) => e.kind !== "bill")} expenseCategories={expenseCategories} />
          <div className="flex gap-2">
            <Link href="/setup?paso=3" className="flex h-11 items-center px-3 text-sm text-muted">
              Atrás
            </Link>
            <LinkButton href="/inicio" className="flex-1">
              <Check size={16} /> Terminar
            </LinkButton>
          </div>
        </>
      )}
    </div>
  );
}
