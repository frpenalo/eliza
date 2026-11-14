const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** "$1,750.50" | "1750.5" | "1,750" → 175050. Devuelve null si no es un monto válido. */
export function parseAmountToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$\s,]/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const negative = cleaned.startsWith("-");
  const [whole, frac = ""] = cleaned.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return negative ? -cents : cents;
}

export function centsToInput(cents: number): string {
  return (Math.abs(cents) / 100).toFixed(2);
}
