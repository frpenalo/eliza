import type { Frequency } from "@/lib/dates";
import type { AccountType } from "@/lib/ledger";

export type { AccountType, Frequency };

export interface Space {
  id: string;
  name: string;
  kind: "personal" | "business";
}

export interface Account {
  id: string;
  space_id: string;
  name: string;
  type: AccountType;
  institution: string | null;
  opening_balance_cents: number;
  verified_balance_cents: number | null;
  verified_at: string | null;
  credit_limit_cents: number | null;
  apr_bps: number | null;
  min_payment_cents: number | null;
  due_day: number | null;
  /** Día de corte del estado de cuenta. Ausente en bases que aún no corrieron el SQL de Crédito. */
  statement_day?: number | null;
  closed_at: string | null;
}

export interface AccountWithBalance extends Account {
  balance_cents: number;
}

export interface Category {
  id: string;
  space_id: string;
  name: string;
  kind: "income" | "expense";
  is_fixed: boolean;
  tier: 1 | 2 | 3 | null;
  sort: number;
  archived: boolean;
}

export interface Bill {
  id: string;
  space_id: string;
  name: string;
  category_id: string | null;
  amount_cents: number;
  frequency: Frequency;
  next_due: string | null;
  pay_from_account_id: string | null;
  liability_account_id: string | null;
  autopay: boolean;
  active: boolean;
}

export interface Envelope {
  id: string;
  space_id: string;
  name: string;
  kind: "bill" | "spending" | "savings";
  bill_id: string | null;
  category_id: string | null;
  weekly_target_cents: number | null;
  savings_pct_bps: number | null;
  sort: number;
  archived: boolean;
}

export interface EnvelopeWithFunds extends Envelope {
  funds_cents: number;
}

export interface Occurrence {
  id: string;
  bill_id: string;
  due_date: string;
  /** Fecha de pago planeada cuando el pago se movió; el vencimiento real sigue en due_date. */
  pay_by: string | null;
  amount_cents: number;
  status: "pending" | "paid";
  transaction_id: string | null;
  paid_at: string | null;
}

export interface OccurrenceWithBill extends Occurrence {
  bill: Bill;
}

export interface Transaction {
  id: string;
  space_id: string;
  account_id: string;
  date: string;
  amount_cents: number;
  payee: string | null;
  memo: string | null;
  category_id: string | null;
  envelope_id: string | null;
  transfer_id: string | null;
  source: "manual" | "assistant" | "voice" | "csv" | "system";
}

export interface TransactionRow extends Transaction {
  account: { name: string; type: AccountType } | null;
  category: { name: string } | null;
}

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  checking: "Cheques",
  savings: "Ahorros",
  cash: "Efectivo",
  credit_card: "Tarjeta de crédito",
  loan: "Préstamo",
};

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  weekly: "Semanal",
  biweekly: "Cada dos semanas",
  monthly: "Mensual",
  yearly: "Anual",
  once: "Una sola vez",
};

export interface CreditScore {
  id: string;
  date: string;
  score: number;
  source: string | null;
}
