import { z } from "zod";
import { isISODate } from "@/lib/dates";
import { parseAmountToCents } from "@/lib/money";

export const uuid = z.string().uuid("Identificador inválido");

export const isoDate = z.string().refine(isISODate, "Fecha inválida");

/** Monto positivo escrito por el usuario ("1,750.50") → centavos. */
export const positiveAmount = z.string().transform((raw, ctx) => {
  const cents = parseAmountToCents(raw);
  if (cents === null || cents <= 0) {
    ctx.addIssue({ code: "custom", message: "Monto inválido: usa números, por ejemplo 45.50" });
    return z.NEVER;
  }
  return cents;
});

/** Monto que puede ser cero o vacío (saldos iniciales). */
export const amountOrZero = z.string().transform((raw, ctx) => {
  if (raw.trim() === "") return 0;
  const cents = parseAmountToCents(raw);
  if (cents === null || cents < 0) {
    ctx.addIssue({ code: "custom", message: "Monto inválido" });
    return z.NEVER;
  }
  return cents;
});

export const optionalText = z
  .string()
  .trim()
  .max(200, "Máximo 200 caracteres")
  .transform((s) => (s === "" ? null : s))
  .optional()
  .default("");

export const requiredName = z.string().trim().min(1, "El nombre es obligatorio").max(80);

export const accountType = z.enum(["checking", "savings", "cash", "credit_card", "loan"]);
export const frequency = z.enum(["weekly", "biweekly", "monthly", "yearly", "once"]);
