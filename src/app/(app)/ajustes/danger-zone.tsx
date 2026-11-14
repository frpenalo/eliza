"use client";

import { useState, useTransition } from "react";
import { deleteAllMyData } from "@/lib/actions/settings";
import { Button, ErrorText, Input } from "@/components/ui";

export function DangerZone() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-sm text-bad">
        Eliminar todos mis datos
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-bad/40 p-3">
      <p className="text-sm">
        Esto borra espacios, cuentas, movimientos, facturas y sobres. No se puede deshacer. Descarga el CSV antes si lo quieres conservar.
      </p>
      <Input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Escribe BORRAR" />
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        <Button
          variant="danger"
          disabled={pending || confirmation !== "BORRAR"}
          onClick={() =>
            start(async () => {
              const r = await deleteAllMyData({ confirmation });
              if (r && !r.ok) setError(r.error);
            })
          }
        >
          {pending ? "Borrando…" : "Borrar todo"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
