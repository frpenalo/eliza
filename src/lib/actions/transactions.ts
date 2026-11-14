"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSpace } from "@/lib/dal";
import { isoDate, optionalText, positiveAmount, uuid } from "./schemas";
import { fail, parse, type ActionResult } from "./result";

const expenseSchema = z.object({
  id: uuid,
  accountId: uuid,
  date: isoDate,
  amount: positiveAmount,
  payee: optionalText,
  memo: optionalText,
  categoryId: uuid.nullable(),
});

export type CreateExpenseInput = z.input<typeof expenseSchema>;

/** Gasto. El id lo genera el cliente para que un reintento no lo duplique. */
export async function createExpense(input: CreateExpenseInput): Promise<ActionResult> {
  try {
    const v = parse(expenseSchema, input);
    const { supabase, space } = await requireSpace();

    let envelopeId: string | null = null;
    if (v.categoryId) {
      const { data: env } = await supabase
        .from("envelopes")
        .select("id")
        .eq("space_id", space.id)
        .eq("kind", "spending")
        .eq("archived", false)
        .eq("category_id", v.categoryId)
        .limit(1)
        .maybeSingle();
      envelopeId = (env as { id: string } | null)?.id ?? null;
    }

    const { error } = await supabase.from("transactions").insert({
      id: v.id,
      space_id: space.id,
      account_id: v.accountId,
      date: v.date,
      amount_cents: -v.amount,
      payee: v.payee,
      memo: v.memo,
      category_id: v.categoryId,
      envelope_id: envelopeId,
      source: "manual",
    });
    if (error && error.code !== "23505") throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const transferSchema = z.object({
  fromAccountId: uuid,
  toAccountId: uuid,
  date: isoDate,
  amount: positiveAmount,
  memo: optionalText,
  envelopeId: uuid.nullable().default(null),
});

export type CreateTransferInput = z.input<typeof transferSchema>;

export async function createTransfer(input: CreateTransferInput): Promise<ActionResult> {
  try {
    const v = parse(transferSchema, input);
    const { supabase, space } = await requireSpace();
    const { error } = await supabase.rpc("create_transfer", {
      p_space: space.id,
      p_from: v.fromAccountId,
      p_to: v.toAccountId,
      p_date: v.date,
      p_amount: v.amount,
      p_memo: v.memo,
      p_envelope: v.envelopeId,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteTransaction(input: { id: string }): Promise<ActionResult> {
  try {
    const id = parse(uuid, input.id);
    const { supabase } = await requireSpace();
    const { error } = await supabase.rpc("delete_transaction", { p_id: id });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const incomeSchema = z.object({
  id: uuid,
  accountId: uuid,
  date: isoDate,
  amountCents: z.number().int().positive(),
  payee: optionalText,
  categoryId: uuid.nullable(),
  allocations: z.array(
    z.object({
      envelopeId: uuid,
      amountCents: z.number().int().nonnegative(),
    }),
  ),
});

export type ConfirmIncomeInput = z.input<typeof incomeSchema>;

/** Guarda el cobro y su reparto en una sola transacción SQL. */
export async function confirmIncome(input: ConfirmIncomeInput): Promise<ActionResult> {
  try {
    const v = parse(incomeSchema, input);
    const total = v.allocations.reduce((s, a) => s + a.amountCents, 0);
    if (total > v.amountCents) throw new Error("Las reservas superan el ingreso");
    const { supabase, space } = await requireSpace();
    const { error } = await supabase.rpc("confirm_income", {
      p_id: v.id,
      p_space: space.id,
      p_account: v.accountId,
      p_date: v.date,
      p_amount: v.amountCents,
      p_payee: v.payee,
      p_memo: null,
      p_category: v.categoryId,
      p_source: "manual",
      p_allocations: v.allocations
        .filter((a) => a.amountCents > 0)
        .map((a) => ({ envelope_id: a.envelopeId, amount_cents: a.amountCents })),
    });
    if (error && error.code !== "23505") throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
