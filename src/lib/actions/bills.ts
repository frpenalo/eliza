"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSpace } from "@/lib/dal";
import { todayISO } from "@/lib/dates";
import { frequency, isoDate, optionalText, positiveAmount, requiredName, uuid } from "./schemas";
import { fail, parse, type ActionResult } from "./result";

const createSchema = z.object({
  name: requiredName,
  categoryId: uuid.nullable(),
  amount: positiveAmount,
  frequency,
  nextDue: isoDate,
  payFromAccountId: uuid.nullable(),
  liabilityAccountId: uuid.nullable(),
  autopay: z.boolean().default(false),
});

export type CreateBillInput = z.input<typeof createSchema>;

export async function createBill(input: CreateBillInput): Promise<ActionResult<{ id: string }>> {
  try {
    const v = parse(createSchema, input);
    const { supabase, space } = await requireSpace();
    const { data, error } = await supabase.rpc("create_bill", {
      p_space: space.id,
      p_name: v.name,
      p_category: v.categoryId,
      p_amount: v.amount,
      p_frequency: v.frequency,
      p_next_due: v.nextDue,
      p_pay_from: v.payFromAccountId,
      p_liability: v.liabilityAccountId,
      p_autopay: v.autopay,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true, data: { id: data as string } };
  } catch (e) {
    return fail(e);
  }
}

const updateSchema = z.object({
  id: uuid,
  name: requiredName,
  categoryId: uuid.nullable(),
  amount: positiveAmount,
  frequency,
  nextDue: isoDate,
  payFromAccountId: uuid.nullable(),
});

export type UpdateBillInput = z.input<typeof updateSchema>;

/** Actualiza la factura y su ocurrencia pendiente (monto y fecha). */
export async function updateBill(input: UpdateBillInput): Promise<ActionResult> {
  try {
    const v = parse(updateSchema, input);
    const { supabase } = await requireSpace();
    const { error } = await supabase
      .from("bills")
      .update({
        name: v.name,
        category_id: v.categoryId,
        amount_cents: v.amount,
        frequency: v.frequency,
        next_due: v.nextDue,
        pay_from_account_id: v.payFromAccountId,
      })
      .eq("id", v.id);
    if (error) throw new Error(error.message);
    const { error: envErr } = await supabase
      .from("envelopes")
      .update({ name: v.name, category_id: v.categoryId })
      .eq("bill_id", v.id);
    if (envErr) throw new Error(envErr.message);
    // Si cambia el vencimiento, el pago movido deja de tener sentido y se quita.
    const { error: moveErr } = await supabase
      .from("bill_occurrences")
      .update({ pay_by: null })
      .eq("bill_id", v.id)
      .eq("status", "pending")
      .neq("due_date", v.nextDue);
    if (moveErr) throw new Error(moveErr.message);
    const { error: occErr } = await supabase
      .from("bill_occurrences")
      .update({ amount_cents: v.amount, due_date: v.nextDue })
      .eq("bill_id", v.id)
      .eq("status", "pending");
    if (occErr) throw new Error(occErr.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Da de baja la factura. El sobre se archiva; lo que tenga reservado vuelve a Libre. */
export async function deactivateBill(input: { id: string }): Promise<ActionResult> {
  try {
    const id = parse(uuid, input.id);
    const { supabase } = await requireSpace();
    const { error } = await supabase.from("bills").update({ active: false, next_due: null }).eq("id", id);
    if (error) throw new Error(error.message);
    const { error: occErr } = await supabase
      .from("bill_occurrences")
      .delete()
      .eq("bill_id", id)
      .eq("status", "pending");
    if (occErr) throw new Error(occErr.message);
    const { error: envErr } = await supabase.from("envelopes").update({ archived: true }).eq("bill_id", id);
    if (envErr) throw new Error(envErr.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const paySchema = z.object({
  occurrenceId: uuid,
  accountId: uuid,
  date: isoDate,
  amount: positiveAmount,
  memo: optionalText,
});

export type PayOccurrenceInput = z.input<typeof paySchema>;

export async function payOccurrence(input: PayOccurrenceInput): Promise<ActionResult> {
  try {
    const v = parse(paySchema, input);
    const { supabase } = await requireSpace();
    const { error } = await supabase.rpc("pay_occurrence", {
      p_occurrence: v.occurrenceId,
      p_account: v.accountId,
      p_date: v.date,
      p_amount: v.amount,
      p_memo: v.memo,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const moveSchema = z.object({
  occurrenceId: uuid,
  /** Fecha de pago planeada; vacío quita el movimiento y vuelve al vencimiento. */
  payBy: z.union([isoDate, z.literal("")]),
});

export type MoveOccurrenceInput = z.input<typeof moveSchema>;

/** Mueve el pago de una ocurrencia pendiente a una fecha posterior a su vencimiento. */
export async function moveOccurrence(input: MoveOccurrenceInput): Promise<ActionResult> {
  try {
    const v = parse(moveSchema, input);
    const { supabase } = await requireSpace();
    const { data: occ, error: readErr } = await supabase
      .from("bill_occurrences")
      .select("due_date, status")
      .eq("id", v.occurrenceId)
      .maybeSingle();
    if (readErr) throw new Error(readErr.message);
    const row = occ as { due_date: string; status: string } | null;
    if (!row) throw new Error("Factura no encontrada");
    if (row.status !== "pending") throw new Error("Esta factura ya está pagada");
    if (v.payBy !== "") {
      if (v.payBy <= row.due_date) throw new Error("La fecha nueva debe ser posterior al vencimiento");
      if (v.payBy < todayISO()) throw new Error("La fecha nueva no puede estar en el pasado");
    }
    const { error } = await supabase
      .from("bill_occurrences")
      .update({ pay_by: v.payBy === "" ? null : v.payBy })
      .eq("id", v.occurrenceId);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
