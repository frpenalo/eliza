"use client";

import { useState } from "react";
import { addCreditScore } from "@/lib/actions/credit";
import { Button, ErrorText, Field, Input, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

export function ScoreSheet({ open, onClose, today }: { open: boolean; onClose: () => void; today: string }) {
  return (
    <Sheet open={open} onClose={onClose} title="Anotar puntaje">
      {open && <ScoreForm onClose={onClose} today={today} />}
    </Sheet>
  );
}

function ScoreForm({ onClose, today }: { onClose: () => void; today: string }) {
  const [date, setDate] = useState(today);
  const [score, setScore] = useState("");
  const [source, setSource] = useState("");
  const { run, pending, error } = useAction(addCreditScore, onClose);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ date, score, source });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Puntaje" hint="De 300 a 850.">
          <Input inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value)} placeholder="680" required autoFocus />
        </Field>
        <Field label="Fecha">
          <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
        </Field>
      </div>
      <Field label="De dónde salió (opcional)" hint="Anótalo siempre de la misma fuente para que la tendencia sea comparable.">
        <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Experian, app del banco" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={pending || !score}>
        {pending ? "Guardando…" : "Guardar puntaje"}
      </Button>
    </form>
  );
}
