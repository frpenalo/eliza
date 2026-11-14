import { requireUser } from "@/lib/dal";
import { todayISO } from "@/lib/dates";

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Descarga todos los movimientos del usuario (todos los espacios) en CSV. */
export async function GET() {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("transactions")
    .select(
      "date, amount_cents, payee, memo, transfer_id, source, space:spaces(name), account:accounts(name, type), category:categories(name), envelope:envelopes(name)",
    )
    .order("date", { ascending: false })
    .limit(50_000);
  if (error) {
    return new Response(error.message, { status: 500 });
  }

  type Row = {
    date: string;
    amount_cents: number;
    payee: string | null;
    memo: string | null;
    transfer_id: string | null;
    source: string;
    space: { name: string } | null;
    account: { name: string; type: string } | null;
    category: { name: string } | null;
    envelope: { name: string } | null;
  };

  const header = ["fecha", "monto", "espacio", "cuenta", "tipo_cuenta", "categoria", "sobre", "beneficiario", "nota", "transferencia", "origen"];
  const lines = [header.join(",")];
  for (const r of (data ?? []) as unknown as Row[]) {
    lines.push(
      [
        r.date,
        (r.amount_cents / 100).toFixed(2),
        r.space?.name,
        r.account?.name,
        r.account?.type,
        r.category?.name,
        r.envelope?.name,
        r.payee,
        r.memo,
        r.transfer_id ? "sí" : "",
        r.source,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return new Response(`﻿${lines.join("\n")}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="eliza-movimientos-${todayISO()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
