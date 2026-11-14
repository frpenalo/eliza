import { describe, expect, it } from "vitest";
import {
  addDays,
  advanceDue,
  isFriday,
  nextDueFromDay,
  paydaysStrictlyBetween,
  weekEnd,
  weekStart,
} from "./dates";

describe("semana financiera viernes a jueves", () => {
  it("el 6-nov-2026 es viernes", () => {
    expect(isFriday("2026-11-06")).toBe(true);
    expect(isFriday("2026-11-07")).toBe(false);
  });

  it("weekStart devuelve el viernes de la semana", () => {
    expect(weekStart("2026-11-06")).toBe("2026-11-06");
    expect(weekStart("2026-11-07")).toBe("2026-11-06");
    expect(weekStart("2026-11-12")).toBe("2026-11-06");
    expect(weekStart("2026-11-13")).toBe("2026-11-13");
  });

  it("weekEnd es el jueves siguiente", () => {
    expect(weekEnd("2026-11-08")).toBe("2026-11-12");
  });
});

describe("paydaysStrictlyBetween", () => {
  it("cuenta los viernes estrictamente entre las dos fechas", () => {
    expect(paydaysStrictlyBetween("2026-11-06", "2026-12-01")).toBe(3); // 13, 20, 27
    expect(paydaysStrictlyBetween("2026-11-06", "2026-11-20")).toBe(1); // 13; el 20 no cuenta
    expect(paydaysStrictlyBetween("2026-11-06", "2026-11-25")).toBe(2); // 13, 20
  });

  it("devuelve 0 si vence antes del próximo viernes o ya venció", () => {
    expect(paydaysStrictlyBetween("2026-11-06", "2026-11-12")).toBe(0);
    expect(paydaysStrictlyBetween("2026-11-06", "2026-11-13")).toBe(0);
    expect(paydaysStrictlyBetween("2026-11-06", "2026-11-01")).toBe(0);
  });

  it("desde un sábado cuenta igual que desde el viernes anterior", () => {
    expect(paydaysStrictlyBetween("2026-11-07", "2026-12-01")).toBe(3);
  });
});

describe("advanceDue", () => {
  it("avanza según la frecuencia", () => {
    expect(advanceDue("2026-11-06", "weekly")).toBe("2026-11-13");
    expect(advanceDue("2026-11-06", "biweekly")).toBe("2026-11-20");
    expect(advanceDue("2026-11-06", "monthly")).toBe("2026-12-06");
    expect(advanceDue("2026-11-06", "yearly")).toBe("2027-11-06");
    expect(advanceDue("2026-11-06", "once")).toBeNull();
  });

  it("al avanzar un mes respeta el último día del mes corto", () => {
    expect(advanceDue("2026-01-31", "monthly")).toBe("2026-02-28");
  });

  it("addDays cruza fin de año", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("nextDueFromDay", () => {
  it("si el día aún no pasa, vence este mes", () => {
    expect(nextDueFromDay("2026-11-14", 20)).toBe("2026-11-20");
    expect(nextDueFromDay("2026-11-14", 14)).toBe("2026-11-14");
  });

  it("si el día ya pasó, vence el mes siguiente", () => {
    expect(nextDueFromDay("2026-11-14", 5)).toBe("2026-12-05");
  });

  it("en diciembre salta a enero del año siguiente", () => {
    expect(nextDueFromDay("2026-12-10", 5)).toBe("2027-01-05");
    expect(nextDueFromDay("2026-12-31", 30)).toBe("2027-01-30");
  });

  it("recorta al último día de un mes corto", () => {
    expect(nextDueFromDay("2027-01-31", 30)).toBe("2027-02-28");
    expect(nextDueFromDay("2026-02-10", 31)).toBe("2026-02-28");
  });
});
