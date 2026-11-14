"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signIn } from "@/lib/actions/auth";
import { Button, ErrorText, Field, Input } from "@/components/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, { error: null });
  const params = useSearchParams();
  const blocked = params.get("error") === "no-autorizado";

  return (
    <form action={action} className="space-y-4">
      <Field label="Correo">
        <Input name="email" type="email" autoComplete="username" required autoFocus />
      </Field>
      <Field label="Contraseña">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <ErrorText>{state.error}</ErrorText>
      {blocked && <ErrorText>Esta cuenta no está autorizada para entrar a Eliza.</ErrorText>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <p className="text-center text-xs text-muted">
        Acceso privado. El registro está cerrado; el usuario se crea desde Supabase.
      </p>
    </form>
  );
}
