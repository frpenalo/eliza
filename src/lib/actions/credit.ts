"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSpace } from "@/lib/dal";
import { amountOrZero, isoDate, optionalText, uuid } from "./schemas";
import { fail, parse, type ActionResult } from "./result";

const creditInfoSchema = z.object({
  id: uuid,
  creditLimit: amountOrZero,
  statementDay: z
    .string()
    .trim()
    .transform((s, ctx) => {
      if (s === "") return null;
      const n = Number(s);
      if (!Number.isInteger(n) || n < 1 || n > 31) {
        ctx.addIssue({ code: "custom", message: "Día de corte entre 1 y 31" });
        return z.NEVER;
      }
      return n;
    }),
});

/** Límite y día de corte de una tarjeta. Vacío borra el dato. */
export async function updateCreditInfo(input: z.input<typeof creditInfoSchema>): Promise<ActionResult> {
  try {
    const v = parse(creditInfoSchema, input);
    const { supabase } = await requireSpace();
    const { error } = await supabase
      .from("accounts")
      .update({ credit_limit_cents: v.creditLimit || null, statement_day: v.statementDay })
      .eq("id", v.id)
      .eq("type", "credit_card");
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const scoreSchema = z.object({
  date: isoDate,
  score: z
    .string()
    .trim()
    .transform((s, ctx) => {
      const n = Number(s);
      if (!Number.isInteger(n) || n < 300 || n > 850) {
        ctx.addIssue({ code: "custom", message: "El puntaje va de 300 a 850" });
        return z.NEVER;
      }
      return n;
    }),
  source: optionalText,
});

export async function addCreditScore(input: z.input<typeof scoreSchema>): Promise<ActionResult> {
  try {
    const v = parse(scoreSchema, input);
    const { supabase, space } = await requireSpace();
    const { error } = await supabase
      .from("credit_scores")
      .insert({ space_id: space.id, date: v.date, score: v.score, source: v.source });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteCreditScore(input: { id: string }): Promise<ActionResult> {
  try {
    const id = parse(uuid, input.id);
    const { supabase } = await requireSpace();
    const { error } = await supabase.from("credit_scores").delete().eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
