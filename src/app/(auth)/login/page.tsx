import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-accent">Eliza</p>
        <h1 className="mt-1 text-2xl font-semibold">Tu dinero, claro.</h1>
        <p className="mt-1 text-sm text-muted">Cuánto tienes, cuánto debes y qué vence.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
