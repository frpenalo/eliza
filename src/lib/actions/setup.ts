"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/dal";
import { requiredName } from "./schemas";
import { fail, parse, type ActionResult } from "./result";

const schema = z.object({ name: requiredName });

export async function createPersonalSpace(input: { name: string }): Promise<ActionResult<{ spaceId: string }>> {
  try {
    const { name } = parse(schema, input);
    const { supabase } = await requireUser();
    const { data, error } = await supabase.rpc("create_space_with_defaults", {
      p_name: name,
      p_kind: "personal",
    });
    if (error) throw new Error(error.message);
    revalidatePath("/", "layout");
    return { ok: true, data: { spaceId: data as string } };
  } catch (e) {
    return fail(e);
  }
}
