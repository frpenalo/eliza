"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { closeAccount } from "@/lib/actions/accounts";
import { formatShort } from "@/lib/dates";
import { isAsset, totalDebt, totalInAccounts } from "@/lib/ledger";
import { ACCOUNT_TYPE_LABEL, type AccountWithBalance } from "@/lib/types";
import { Button, Card, Empty, Money, SectionTitle } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { AccountSheet } from "@/components/sheets/account-sheet";
import { VerifySheet } from "@/components/sheets/verify-sheet";

export function Cuentas({ today, accounts }: { today: string; accounts: AccountWithBalance[] }) {
  const [creating, setCreating] = useState(false);
  const [verifying, setVerifying] = useState<AccountWithBalance | null>(null);
  const close = useAction(closeAccount);

  const assets = accounts.filter((a) => isAsset(a.type));
  const liabilities = accounts.filter((a) => !isAsset(a.type));

  function Row({ a }: { a: AccountWithBalance }) {
    const liability = !isAsset(a.type);
    const shown = liability ? -a.balance_cents : a.balance_cents;
    const verified = a.verified_balance_cents === null ? null : liability ? -a.verified_balance_cents : a.verified_balance_cents;
    const diff = verified === null ? null : shown - verified;
    return (
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{a.name}</p>
            <p className="text-xs text-muted">
              {ACCOUNT_TYPE_LABEL[a.type]}
              {a.institution ? ` · ${a.institution}` : ""}
              {a.type === "credit_card" && a.credit_limit_cents ? (
                <>
                  {" · límite "}
                  <Money cents={a.credit_limit_cents} />
                </>
              ) : null}
              {a.apr_bps ? ` · ${(a.apr_bps / 100).toFixed(2)} %` : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted">{liability ? "Debes" : "Registrado"}</p>
            <Money cents={shown} tone={liability && shown > 0 ? "bad" : "default"} className="font-semibold" />
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          {verified === null ? (
            <span className="text-muted">Sin verificar con el banco</span>
          ) : diff === 0 ? (
            <span className="text-good">
              Coincide con el banco · {a.verified_at ? formatShort(a.verified_at) : ""}
            </span>
          ) : (
            <span className="text-warn">
              Banco: <Money cents={verified} /> ({a.verified_at ? formatShort(a.verified_at) : ""}) · diferencia{" "}
              <Money cents={diff ?? 0} signed />
            </span>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setVerifying(a)}>
              Verificar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-muted"
              disabled={close.pending}
              onClick={() => {
                if (confirm(`¿Cerrar “${a.name}”? Sus movimientos se conservan, pero deja de aparecer.`)) close.run({ id: a.id });
              }}
            >
              Cerrar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Cuentas</h1>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus size={16} /> Nueva
        </Button>
      </div>

      <section>
        <SectionTitle action={<Money cents={totalInAccounts(accounts)} className="text-sm font-semibold" />}>En cuentas</SectionTitle>
        {assets.length === 0 ? (
          <Empty>Agrega tu cuenta de cheques, ahorros o efectivo.</Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {assets.map((a) => (
              <Row key={a.id} a={a} />
            ))}
          </Card>
        )}
      </section>

      <section>
        <SectionTitle action={<Money cents={totalDebt(accounts)} tone={totalDebt(accounts) > 0 ? "bad" : "default"} className="text-sm font-semibold" />}>
          Deudas
        </SectionTitle>
        {liabilities.length === 0 ? (
          <Empty>Sin tarjetas ni préstamos registrados.</Empty>
        ) : (
          <Card className="divide-y divide-line p-0">
            {liabilities.map((a) => (
              <Row key={a.id} a={a} />
            ))}
          </Card>
        )}
      </section>
      {close.error && <p className="text-sm text-bad">{close.error}</p>}

      <AccountSheet open={creating} onClose={() => setCreating(false)} />
      <VerifySheet account={verifying} onClose={() => setVerifying(null)} today={today} />
    </div>
  );
}
