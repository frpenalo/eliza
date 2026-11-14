import { describe, expect, it } from "vitest";
import {
  accountBalance,
  envelopeFunds,
  payByDate,
  periodTotals,
  totalDebt,
  totalInAccounts,
  type LedgerTx,
} from "./ledger";

const checking = "acc-checking";
const card = "acc-card";

describe("transferencias y pagos de tarjeta", () => {
  const txs: LedgerTx[] = [
    { account_id: checking, amount_cents: 175_000, transfer_id: null, envelope_id: null },
    // Compra con tarjeta: gasto en Alimentación, la deuda sube.
    { account_id: card, amount_cents: -8_500, transfer_id: null, envelope_id: "e-comida" },
    // Pago de la tarjeta: transferencia cheques → tarjeta, cargada al sobre del mínimo.
    { account_id: checking, amount_cents: -7_500, transfer_id: "tr-1", envelope_id: "e-min-card" },
    { account_id: card, amount_cents: 7_500, transfer_id: "tr-1", envelope_id: null },
  ];

  it("la transferencia no altera ingresos ni gastos", () => {
    expect(periodTotals(txs)).toEqual({ incomeCents: 175_000, expenseCents: 8_500 });
  });

  it("el pago de tarjeta reduce la deuda sin generar gasto", () => {
    const cardBalance = accountBalance(-20_000, txs, card);
    expect(cardBalance).toBe(-21_000); // -20,000 - 8,500 + 7,500
    expect(totalDebt([{ type: "credit_card", balance_cents: cardBalance }])).toBe(21_000);
  });

  it("el saldo de cheques baja por el pago", () => {
    expect(accountBalance(50_000, txs, checking)).toBe(217_500);
  });

  it("los fondos del sobre bajan con lo cargado a él", () => {
    const allocations = [
      { envelope_id: "e-comida", amount_cents: 20_000 },
      { envelope_id: "e-min-card", amount_cents: 7_500 },
    ];
    expect(envelopeFunds("e-comida", allocations, txs)).toBe(11_500);
    expect(envelopeFunds("e-min-card", allocations, txs)).toBe(0);
  });

  it("en cuentas suma solo activos; la deuda suma solo pasivos", () => {
    const accounts = [
      { type: "checking" as const, balance_cents: 217_500 },
      { type: "savings" as const, balance_cents: 100_000 },
      { type: "credit_card" as const, balance_cents: -21_000 },
      { type: "loan" as const, balance_cents: -500_000 },
    ];
    expect(totalInAccounts(accounts)).toBe(317_500);
    expect(totalDebt(accounts)).toBe(521_000);
  });
});

describe("payByDate", () => {
  it("usa el vencimiento cuando el pago no se movió", () => {
    expect(payByDate({ due_date: "2026-11-16", pay_by: null })).toBe("2026-11-16");
  });

  it("usa la fecha planeada cuando el pago se movió", () => {
    expect(payByDate({ due_date: "2026-11-16", pay_by: "2026-11-21" })).toBe("2026-11-21");
  });
});

