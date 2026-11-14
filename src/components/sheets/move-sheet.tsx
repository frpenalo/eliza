"use client";

import { useState } from "react";
import { moveOccurrence } from "@/lib/actions/bills";
import { crossesReportableLine, lastSafePayDate } from "@/lib/credit";
import { addDays, daysBetween, formatShort } from "@/lib/dates";
import type { OccurrenceWithBill } from "@/lib/types";
import { Button, ErrorText, Field, Input, Money, Sheet } from "@/components/ui";
import { useAction } from "@/components/use-action";

export function MoveSheet({
  occurrence,
  onClose,
  today,
}: {
  occurrence: OccurrenceWithBill | null;
  onClose: () => void;
  today: string;
}) {
  return (
    <Sheet open={occurrence !== null} onClose={onClose} title={occurrence ? `Mover pago de ${occurrence.bill.name}` : ""}>
      {occurrence && <MoveForm key={occurrence.id} occurrence={occurrence} onClose={onClose} today={today} />}
    </Sheet>
  );
}

function MoveForm({ occurrence, onClose, today }: { occurrence: OccurrenceWithBill; onClose: () => void; today: string }) {
  const dayAfterDue = addDays(occurrence.due_date, 1);
  const earliest = dayAfterDue > today ? dayAfterDue : today;
  const [payBy, setPayBy] = useState(occurrence.pay_by ?? earliest);
  const { run, pending, error } = useAction(moveOccurrence, onClose);
  const daysLate = payBy ? daysBetween(occurrence.due_date, payBy) : 0;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run({ occurrenceId: occurrence.id, payBy });
      }}
    >
      <p className="text-sm text-muted">
        Vence {formatShort(occurrence.due_date)} · <Money cents={occurrence.amount_cents} />
      </p>
      <Field
        label="La voy a pagar el"
        hint={daysLate > 0 ? `${daysLate} día${daysLate === 1 ? "" : "s"} después del vencimiento.` : undefined}
      >
        <Input type="date" value={payBy} min={earliest} onChange={(e) => setPayBy(e.target.value)} required autoFocus />
      </Field>
      <p className="text-xs text-muted">
        El vencimiento real no cambia. Eliza no sabe si este acreedor cobra recargo por pagar después: eso lo decides tú.
      </p>
      {occurrence.bill.liability_account_id && payBy && crossesReportableLine(occurrence.due_date, payBy) && (
        <p className="text-sm text-bad">
          Con esta fecha el atraso llega a 30 días y el acreedor puede reportarlo al buró. El último día sin cruzar esa línea es el{" "}
          {formatShort(lastSafePayDate(occurrence.due_date))}.
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={pending || !payBy}>
        {pending ? "Guardando…" : "Mover pago"}
      </Button>
      {occurrence.pay_by && (
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={pending}
          onClick={() => run({ occurrenceId: occurrence.id, payBy: "" })}
        >
          Volver al vencimiento original
        </Button>
      )}
    </form>
  );
}
