"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/actions/result";

/** Ejecuta una server action con estado de carga y error; refresca la página al terminar bien. */
export function useAction<TInput, TData = unknown>(
  action: (input: TInput) => Promise<ActionResult<TData>>,
  onSuccess?: (data: TData | undefined) => void,
) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    (input: TInput) => {
      setError(null);
      start(async () => {
        const result = await action(input);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.refresh();
        onSuccess?.(result.data);
      });
    },
    [action, onSuccess, router],
  );

  return { run, pending, error, clearError: () => setError(null) };
}
