import { describe, expect, it } from "vitest";
import {
  cardStatuses,
  crossesReportableLine,
  daysLate,
  lastSafePayDate,
  payToReachCents,
  payoffPlan,
  reportableDate,
  totalUtilizationBps,
  utilizationBand,
  utilizationBps,
  type CreditCardInput,
} from "./credit";

const card = (over: Partial<CreditCardInput> & { id: string }): CreditCardInput => ({
  name: over.id,
  owedCents: 0,
  limitCents: null,
  statementDay: null,
  ...over,
});

describe("utilización de una tarjeta", () => {
  it("es lo que se debe entre el límite, en puntos base", () => {
    expect(utilizationBps(45_000, 100_000)).toBe(4_500);
    expect(utilizationBps(100_000, 100_000)).toBe(10_000);
  });

  it("sin límite conocido no se calcula", () => {
    expect(utilizationBps(45_000, null)).toBeNull();
    expect(utilizationBps(45_000, 0)).toBeNull();
  });

  it("un saldo a favor cuenta como cero", () => {
    expect(utilizationBps(-2_000, 100_000)).toBe(0);
  });

  it("puede pasar de 100 % cuando se excede el límite", () => {
    expect(utilizationBps(120_000, 100_000)).toBe(12_000);
  });

  it("clasifica en tres bandas con corte en 30 % y 50 %", () => {
    expect(utilizationBand(2_999)).toBe("good");
    expect(utilizationBand(3_000)).toBe("warn");
    expect(utilizationBand(4_999)).toBe("warn");
    expect(utilizationBand(5_000)).toBe("bad");
  });
});

describe("cuánto pagar para reportar por debajo de 30 %", () => {
  it("lleva el saldo a 29 % del límite", () => {
    // límite 1,000 → 29 % son 290; debe 450 → paga 160
    expect(payToReachCents(45_000, 100_000)).toBe(16_000);
  });

  it("no pide nada si ya está en la meta", () => {
    expect(payToReachCents(29_000, 100_000)).toBe(0);
    expect(payToReachCents(5_000, 100_000)).toBe(0);
  });

  it("sin límite no hay cifra", () => {
    expect(payToReachCents(45_000, null)).toBeNull();
  });

  it("después de pagar esa cifra la tarjeta queda bajo 30 %", () => {
    const owed = 77_777;
    const limit = 123_456;
    const pay = payToReachCents(owed, limit) ?? 0;
    expect(utilizationBps(owed - pay, limit)).toBeLessThan(3_000);
  });
});

describe("utilización total", () => {
  it("suma solo las tarjetas con límite conocido", () => {
    const cards = [
      card({ id: "a", owedCents: 50_000, limitCents: 100_000 }),
      card({ id: "b", owedCents: 10_000, limitCents: 300_000 }),
      card({ id: "sin-limite", owedCents: 99_000, limitCents: null }),
    ];
    // 600 de 4,000 = 15 %
    expect(totalUtilizationBps(cards)).toBe(1_500);
  });

  it("es nula si ninguna tarjeta tiene límite", () => {
    expect(totalUtilizationBps([card({ id: "a", owedCents: 5_000 })])).toBeNull();
    expect(totalUtilizationBps([])).toBeNull();
  });
});

describe("estado por tarjeta", () => {
  const cards = [
    card({ id: "baja", owedCents: 10_000, limitCents: 100_000, statementDay: 20 }),
    card({ id: "alta", owedCents: 90_000, limitCents: 100_000, statementDay: 5 }),
    card({ id: "sin-limite", owedCents: 40_000 }),
  ];
  const got = cardStatuses(cards, "2026-11-14");

  it("ordena de mayor a menor utilización y deja al final las que no tienen límite", () => {
    expect(got.map((c) => c.id)).toEqual(["alta", "baja", "sin-limite"]);
  });

  it("calcula el próximo corte desde el día de corte", () => {
    expect(got[0].nextStatement).toBe("2026-12-05");
    expect(got[1].nextStatement).toBe("2026-11-20");
    expect(got[2].nextStatement).toBeNull();
  });
});

describe("plan para un dinero extra", () => {
  const cards = [
    card({ id: "media", owedCents: 45_000, limitCents: 100_000 }), // 45 %, necesita 160
    card({ id: "tope", owedCents: 95_000, limitCents: 100_000 }), // 95 %, necesita 660
    card({ id: "bien", owedCents: 5_000, limitCents: 100_000 }), // 5 %
  ];

  it("empieza por la de mayor utilización", () => {
    const plan = payoffPlan(cards, 50_000);
    expect(plan).toEqual([{ id: "tope", name: "tope", payCents: 50_000, utilizationAfterBps: 4_500 }]);
  });

  it("al llegar a la meta en una, sigue con la siguiente", () => {
    const plan = payoffPlan(cards, 70_000);
    expect(plan.map((p) => [p.id, p.payCents])).toEqual([
      ["tope", 66_000],
      ["media", 4_000],
    ]);
  });

  it("nunca reparte más de lo disponible ni toca las que ya están bien", () => {
    const plan = payoffPlan(cards, 1_000_000);
    expect(plan.map((p) => p.id)).toEqual(["tope", "media"]);
    expect(plan.reduce((s, p) => s + p.payCents, 0)).toBe(82_000);
  });

  it("sin dinero no propone nada", () => {
    expect(payoffPlan(cards, 0)).toEqual([]);
    expect(payoffPlan(cards, -500)).toEqual([]);
  });
});

describe("la línea de los 30 días de atraso", () => {
  it("cuenta los días desde el vencimiento real", () => {
    expect(daysLate("2026-11-10", "2026-11-14")).toBe(4);
    expect(daysLate("2026-11-20", "2026-11-14")).toBe(0);
  });

  it("el atraso es reportable desde el día 30 y el último día seguro es el 29", () => {
    expect(reportableDate("2026-11-10")).toBe("2026-12-10");
    expect(lastSafePayDate("2026-11-10")).toBe("2026-12-09");
  });

  it("pagar el día 29 no cruza la línea; pagar el día 30 sí", () => {
    expect(crossesReportableLine("2026-11-10", "2026-12-09")).toBe(false);
    expect(crossesReportableLine("2026-11-10", "2026-12-10")).toBe(true);
  });
});
