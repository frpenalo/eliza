import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Space } from "@/lib/types";

/** Capa de acceso: toda página y acción pasa por aquí antes de tocar datos. */
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
});

/** Usuario con al menos un espacio. Sin espacios manda al asistente inicial. */
export const requireSpace = cache(async () => {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("spaces")
    .select("id, name, kind")
    .order("created_at", { ascending: true });
  const spaces = (data ?? []) as Space[];
  if (spaces.length === 0) redirect("/setup");
  const space = spaces.find((s) => s.kind === "personal") ?? spaces[0];
  return { supabase, user, space, spaces };
});
