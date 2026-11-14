"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSpace } from "@/lib/dal";
import { nextDueFromDay, todayISO } from "@/lib/dates";
import { isAsset } from "@/lib/ledger";
import { accountType, amountOrZero, isoDate, optionalText, requiredName, uuid } from "./schemas";
import { fail, parse, type ActionResult } from "./result";

const createSchema = z.object({
  name: requiredName,
  type: accountType,
  institution: optionalText,
  // Para pasivos el usuario escribe lo que debe (positivo); se guarda negativo.
  openingBalance: amountOrZero,
  creditLimit: amountOrZero.optional(),
  aprPct: z
    .string()
    .trim()
    .transform((s, ctx) => {
      if (s === "") return null;
      const n = Number(s);
      if (!Number.isFinite(n) || n < 0 || n > 200) {
        ctx.addIssue({ code: "custom", message: "Tasa inválida (por ejemplo 24.99)" });
        return z.NEVER;
      }
      return Math.round(n * 100);
    })
    .optional(),
  minPayment: amountOrZero.optional(),
  dueDay: z
    .string()
    .trim()
    .transform((s, ctx) => {
      if (s === "") return null;
      const n = Number(s);
      if (!Number.isInteger(n) || n < 1 || n > 31) {
        ctx.addIssue({ code: "custom", message: "Día de vencimiento entre 1 y 31" });
        return z.NEVER;
      }
      return n;
    })
    .optional(),
});

export type CreateAccountInput = z.input<typeof createSchema>;

export async function createAccount(input: CreateAccountInput): Promise<ActionResult<{ id: string }>> {
  try {
    const v = parse(createSchema, input);
    const { supabase, space } = await requireSpace();
    const liability = !isAsset(v.type);
    const { data, error } = await supabase
      .from("accounts")
      .insert({
        space_id: space.id,
        name: v.name,
        type: v.type,
        institution: v.institution,
        opening_balance_cents: liability ? -v.openingBalance : v.openingBalance,
        credit_limit_cents: v.type === "credit_card" ? v.creditLimit ?? null : null,
        apr_bps: liability ? v.aprPct ?? null : null,
        min_payment_cents: liability ? v.minPayment ?? null : null,
        due_day: liability ? v.dueDay ?? null : null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const accountId = (data as { id: string }).id;

    // Un pasivo con mínimo y día de vencimiento genera su factura de pago mínimo.
    if (liability && v.minPayment && v.dueDay) {
      const catName = v.type === "credit_card" ? "Tarjetas de crédito" : "Préstamos";
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("space_id", space.id)
        .eq("kind", "expense")
        .eq("name", catName)
        .maybeSingle();
      const { data: payFrom } = await supabase
        .from("accounts")
        .select("id")
        .eq("space_id", space.id)
        .eq("type", "checking")
        .is("closed_at", null)
        .order("created_at")
        .limit(1)
        .maybeSingle();
      const { error: billErr } = await supabase.rpc("create_bill", {
        p_space: space.id,
        p_name: `Mínimo ${v.name}`,
        p_category: (cat as { id: string } | null)?.id ?? null,
        p_amount: v.minPayment,
        p_frequency: "monthly",
        p_next_due: nextDueFromDay(todayISO(), v.dueDay),
        p_pay_from: (payFrom as { id: string } | null)?.id ?? null,
        p_liability: accountId,
        p_autopay: false,
      });
      if (billErr) throw new Error(billErr.message);
    }

    revalidatePath("/", "layout");
    return { ok: true, data: { id: accountId } };
  } catch (e) {
    return fail(e);
  }
}

const updateSchema = z.object({
  id: uuid,
  name: requiredName,
  institution: optionalText,
  creditLimit: amountOrZero.optional(),
});

export async function updateAccount(input: z.input<typeof updateSchema>): Promise<ActionResult> {
  try {
    const v = parse(updateSchema, input);
    const { supabase } = await requireSpace();
    const { error } = await supabase
      .from("accounts")
      .update({
        name: v.name,
        institution: v.institution,
        ...(v.creditLimit !== undefined ? { credit_limit_cents: v.creditLimit || null } : {}),
      })
      .eq("id", v.id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const verifySchema = z.object({
  id: uuid,
  balance: amountOrZero,
  date: isoDate,
});

/** Saldo que muestra el banco. Para pasivos se escribe lo que se debe y se guarda negativo. */
export async function verifyBalance(input: z.input<typeof verifySchema>): Promise<ActionResult> {
  try {
    const v = parse(verifySchema, input);
    const { supabase } = await requireSpace();
    const { data: acc, error: readErr } = await supabase.from("accounts").select("type").eq("id", v.id).single();
    if (readErr) throw new Error(readErr.message);
    const liability = !isAsset((acc as { type: "checking" }).type);
    const { error } = await supabase
      .from("accounts")
      .update({ verified_balance_cents: liability ? -v.balance : v.balance, verified_at: v.date })
      .eq("id", v.id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function closeAccount(input: { id: string }): Promise<ActionResult> {
  try {
    const id = parse(uuid, input.id);
    const { supabase } = await requireSpace();
    const { error } = await supabase.from("accounts").update({ closed_at: todayISO() }).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
