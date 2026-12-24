export const money = (n: number) => `$${n >= 1 ? (Number.isInteger(n) ? n : n.toFixed(2)) : String(Number(n.toFixed(4))).replace(/^(0\.\d)$/, "$10")}`;

export const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Chart coordinates, rounded so server and browser always agree. */
export const px = (n: number) => Math.round(n * 10) / 10;

export const bigMoney = (n: number) =>
  n > 0 && n < 0.01 ? "under $0.01" : n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: n < 100 && !Number.isInteger(n) ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 });

/** 1048576 and 1000000 are both "1M" to a reader. */
export const tokens = (n: number | null) =>
  n === null ? "Not stated" : n >= 950_000 ? `${Number((n / 1e6).toFixed(n >= 1.5e6 ? 1 : 0))}M` : `${Math.round(n / 1000)}K`;

export const date = (iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
