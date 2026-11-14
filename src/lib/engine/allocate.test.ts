import { describe, expect, it } from "vitest";
import { allocate, type AllocateInput } from "./allocate";

// Viernes 6-nov-2026. Renta vence martes 1-dic: quedan los viernes 13, 20 y 27
// antes del vencimiento, más este cobro = 4 cobros.
const base: AllocateInput = {
  incomeCents: 175_000,
  date: "2026-11-06",
  bills: [
    {
      occurrenceId: "o-renta",
      envelopeId: "e-renta",
      name: "Renta",
      dueDate: "2026-12-01",
      targetCents: 150_000,
      fundsCents: 0,
      tier: 1,
    },
    {
      occurrenceId: "o-luz",
      envelopeId: "e-luz",
      name: "Luz",
      dueDate: "2026-11-20",
      targetCents: 12_000,
      fundsCents: 0,
      tier: 1,
    },
    {
      occurrenceId: "o-tarjeta",
      envelopeId: "e-tarjeta",
      name: "Mínimo tarjeta",
      dueDate: "2026-11-25",
      targetCents: 7_500,
      fundsCents: 0,
      tier: 2,
    },
  ],
  spending: [
    { envelopeId: "e-comida", name: "Alimentación", weeklyTargetCents: 20_000, fundsCents: 3_000 },
    { envelopeId: "e-transporte", name: "Transporte", weeklyTargetCents: 8_000, fundsCents: 0 },
  ],
  savings: { envelopeId: "e-ahorro", name: "Ahorro", weeklyFixedCents: null, pctBps: 1_000 },
};

function byEnvelope(result: ReturnType<typeof allocate>) {
  return Object.fromEntries(result.lines.map((l) => [l.envelopeId, l.allocatedCents]));
}

describe("allocate · ejemplo del SPEC", () => {
  const r = allocate(base);
  const got = byEnvelope(r);

  it("reparte parejo cada factura entre los cobros que faltan", () => {
    expect(got["e-renta"]).toBe(37_500); // 1,500 / 4
    expect(got["e-luz"]).toBe(6_000); // 120 / 2 (viernes 6 y 13)
    expect(got["e-tarjeta"]).toBe(2_500); // 75 / 3 (viernes 6, 13 y 20)
  });

  it("llena los sobres semanales hasta su meta contando lo que ya tienen", () => {
    expect(got["e-comida"]).toBe(17_000);
    expect(got["e-transporte"]).toBe(8_000);
  });

  it("ahorra el porcentaje del cobro", () => {
    expect(got["e-ahorro"]).toBe(17_500);
  });

  it("lo que sobra es libre y no hay déficit", () => {
    expect(r.totalAllocatedCents).toBe(88_500);
    expect(r.freeCents).toBe(86_500);
    expect(r.deficits).toEqual([]);
  });

  it("ordena por nivel y dentro del nivel por vencimiento", () => {
    expect(r.lines.map((l) => l.envelopeId)).toEqual([
      "e-luz",
      "e-renta",
      "e-tarjeta",
      "e-comida",
      "e-transporte",
      "e-ahorro",
    ]);
  });
});

describe("allocate · cuando no alcanza", () => {
  it("sacrifica de abajo hacia arriba y reporta el déficit", () => {
    const r = allocate({ ...base, incomeCents: 50_000 });
    const got = byEnvelope(r);
    expect(got["e-luz"]).toBe(6_000);
    expect(got["e-renta"]).toBe(37_500);
    expect(got["e-tarjeta"]).toBe(2_500);
    expect(got["e-comida"]).toBe(4_000);
    expect(got["e-transporte"]).toBe(0);
    expect(got["e-ahorro"]).toBe(0);
    expect(r.freeCents).toBe(0);
    expect(r.deficits.map((d) => [d.envelopeId, d.missingCents])).toEqual([
      ["e-comida", 13_000],
      ["e-transporte", 8_000],
      ["e-ahorro", 5_000],
    ]);
    expect(r.deficits.every((d) => !d.atRisk)).toBe(true);
  });

  it("marca en riesgo una factura esencial que vence antes del próximo cobro", () => {
    const r = allocate({
      ...base,
      incomeCents: 30_000,
      bills: [
        {
          occurrenceId: "o",
          envelopeId: "e-renta",
          name: "Renta",
          dueDate: "2026-11-10",
          targetCents: 150_000,
          fundsCents: 100_000,
          tier: 1,
        },
      ],
      spending: [],
      savings: null,
    });
    expect(r.lines[0].paydaysLeft).toBe(1);
    expect(r.lines[0].askedCents).toBe(50_000);
    expect(r.lines[0].allocatedCents).toBe(30_000);
    expect(r.deficits).toEqual([
      {
        envelopeId: "e-renta",
        name: "Renta",
        tier: 1,
        dueDate: "2026-11-10",
        missingCents: 20_000,
        atRisk: true,
      },
    ]);
  });

  it("una factura vencida pide todo lo que falta de una vez", () => {
    const r = allocate({
      ...base,
      bills: [
        {
          occurrenceId: "o",
          envelopeId: "e-luz",
          name: "Luz",
          dueDate: "2026-11-01",
          targetCents: 12_000,
          fundsCents: 2_000,
          tier: 1,
        },
      ],
      spending: [],
      savings: null,
    });
    expect(r.lines[0].paydaysLeft).toBe(1);
    expect(r.lines[0].allocatedCents).toBe(10_000);
  });
});

describe("allocate · casos límite", () => {
  it("una factura ya fondeada no pide nada", () => {
    const r = allocate({
      ...base,
      bills: [{ ...base.bills[0], fundsCents: 150_000 }],
      spending: [],
      savings: null,
    });
    expect(r.lines).toEqual([]);
    expect(r.freeCents).toBe(175_000);
  });

  it("registrar el cobro un sábado no cambia el número de cobros contados", () => {
    const r = allocate({ ...base, date: "2026-11-07" });
    const renta = r.lines.find((l) => l.envelopeId === "e-renta")!;
    expect(renta.paydaysLeft).toBe(4);
    expect(renta.allocatedCents).toBe(37_500);
  });

  it("redondea hacia arriba al centavo sin pasarse de lo que falta", () => {
    const r = allocate({
      ...base,
      bills: [
        {
          occurrenceId: "o",
          envelopeId: "e",
          name: "X",
          dueDate: "2026-11-25",
          targetCents: 10_000,
          fundsCents: 0,
          tier: 1,
        },
      ],
      spending: [],
      savings: null,
    });
    expect(r.lines[0].paydaysLeft).toBe(3);
    expect(r.lines[0].askedCents).toBe(3_334);
  });

  it("el ahorro fijo semanal gana al porcentaje", () => {
    const r = allocate({
      ...base,
      bills: [],
      spending: [],
      savings: { envelopeId: "e-ahorro", name: "Ahorro", weeklyFixedCents: 5_000, pctBps: 1_000 },
    });
    expect(r.lines[0].allocatedCents).toBe(5_000);
  });

  it("nunca cuenta ingresos futuros: con cobro cero no asigna nada", () => {
    const r = allocate({ ...base, incomeCents: 0 });
    expect(r.totalAllocatedCents).toBe(0);
    expect(r.deficits.length).toBe(r.lines.length);
  });

  it("rechaza montos negativos o no enteros", () => {
    expect(() => allocate({ ...base, incomeCents: -1 })).toThrow();
    expect(() => allocate({ ...base, incomeCents: 10.5 })).toThrow();
  });
});

describe("allocate · pago movido (SPEC §2 y §3)", () => {
  // Viernes 6-nov. Mínimo de $90 que vence el martes 10, antes del cobro del viernes 13.
  const tight: AllocateInput = {
    incomeCents: 3_000,
    date: "2026-11-06",
    bills: [
      {
        occurrenceId: "o-min",
        envelopeId: "e-min",
        name: "Mínimo tarjeta",
        dueDate: "2026-11-10",
        targetCents: 9_000,
        fundsCents: 0,
        tier: 2,
      },
    ],
    spending: [],
    savings: null,
  };

  it("sin mover: pide todo ya y queda en riesgo", () => {
    const r = allocate(tight);
    expect(r.lines[0].paydaysLeft).toBe(1);
    expect(r.lines[0].askedCents).toBe(9_000);
    expect(r.deficits[0]).toMatchObject({ missingCents: 6_000, atRisk: true });
  });

  it("movido a después del próximo cobro: se reparte en dos cobros y sale de riesgo", () => {
    const moved: AllocateInput = {
      ...tight,
      bills: [{ ...tight.bills[0], dueDate: "2026-11-16", officialDueDate: "2026-11-10" }],
    };
    const r = allocate(moved);
    expect(r.lines[0].paydaysLeft).toBe(2);
    expect(r.lines[0].askedCents).toBe(4_500);
    expect(r.lines[0].allocatedCents).toBe(3_000);
    expect(r.deficits[0]).toMatchObject({ missingCents: 1_500, atRisk: false });
  });

  it("la propuesta conserva el vencimiento real para mostrarlo", () => {
    const moved: AllocateInput = {
      ...tight,
      bills: [{ ...tight.bills[0], dueDate: "2026-11-16", officialDueDate: "2026-11-10" }],
    };
    const r = allocate(moved);
    expect(r.lines[0].officialDueDate).toBe("2026-11-10");
    expect(r.deficits[0].officialDueDate).toBe("2026-11-10");
  });

  it("una factura sin mover no lleva vencimiento real aparte", () => {
    expect(allocate(tight).lines[0].officialDueDate).toBeUndefined();
  });
});

