"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSpace, requireUser } from "@/lib/dal";
import { amountOrZero, requiredName, uuid } from "./schemas";
import { fail, parse, type ActionResult } from "./result";

const categorySchema = z.object({
  name: requiredName,
  kind: z.enum(["income", "expense"]),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable().default(null),
});

export async function createCategory(input: z.input<typeof categorySchema>): Promise<ActionResult> {
  try {
    const v = parse(categorySchema, input);
    const { supabase, space } = await requireSpace();
    const { error } = await supabase.from("categories").insert({
      space_id: space.id,
      name: v.name,
      kind: v.kind,
      tier: v.kind === "expense" ? v.tier : null,
      is_fixed: v.tier === 1 || v.tier === 2,
      sort: 500,
    });
    if (error) throw new Error(error.code === "23505" ? "Ya existe una categoría con ese nombre" : error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function archiveCategory(input: { id: string; archived: boolean }): Promise<ActionResult> {
  try {
    const id = parse(uuid, input.id);
    const { supabase } = await requireSpace();
    const { error } = await supabase.from("categories").update({ archived: input.archived }).eq("id", id);
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const targetsSchema = z.array(
  z.object({
    id: uuid,
    weeklyTarget: amountOrZero,
    savingsPct: z
      .string()
      .trim()
      .transform((s, ctx) => {
        if (s === "") return null;
        const n = Number(s);
        if (!Number.isFinite(n) || n < 0 || n > 100) {
          ctx.addIssue({ code: "custom", message: "Porcentaje entre 0 y 100" });
          return z.NEVER;
        }
        return Math.round(n * 100);
      })
      .optional(),
  }),
);

export type EnvelopeTargetInput = z.input<typeof targetsSchema>[number];

/** Metas semanales de los sobres de gasto y del ahorro. */
export async function updateEnvelopeTargets(input: EnvelopeTargetInput[]): Promise<ActionResult> {
  try {
    const rows = parse(targetsSchema, input);
    const { supabase } = await requireSpace();
    for (const r of rows) {
      const { error } = await supabase
        .from("envelopes")
        .update({
          weekly_target_cents: r.weeklyTarget,
          ...(r.savingsPct !== undefined ? { savings_pct_bps: r.savingsPct } : {}),
        })
        .eq("id", r.id);
      if (error) throw new Error(error.message);
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const spendingEnvelopeSchema = z.object({
  name: requiredName,
  categoryId: uuid.nullable(),
  weeklyTarget: amountOrZero,
});

export async function createSpendingEnvelope(input: z.input<typeof spendingEnvelopeSchema>): Promise<ActionResult> {
  try {
    const v = parse(spendingEnvelopeSchema, input);
    const { supabase, space } = await requireSpace();
    const { error } = await supabase.from("envelopes").insert({
      space_id: space.id,
      name: v.name,
      kind: "spending",
      category_id: v.categoryId,
      weekly_target_cents: v.weeklyTarget,
      sort: 50,
    });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteAllMyData(input: { confirmation: string }): Promise<ActionResult> {
  if (input.confirmation !== "BORRAR") {
    return { ok: false, error: "Escribe BORRAR para confirmar" };
  }
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("delete_all_my_data");
  if (error) return fail(error.message);
  revalidatePath("/", "layout");
  redirect("/setup");
}
