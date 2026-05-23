// Display-currency helper. The trading engine numbers stay numerically the same;
// we just relabel the prefix per the user's "switch entire currency to KES" rule.
export const CURRENCY_CODE = "KES";
export const CURRENCY_SYMBOL = "KSh";

export function money(n: number): string {
  const abs = Math.abs(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${n < 0 ? "-" : ""}${CURRENCY_SYMBOL} ${abs}`;
}

export function moneySigned(n: number): string {
  const sign = n >= 0 ? "+" : "-";
  const abs = Math.abs(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${CURRENCY_SYMBOL} ${abs}`;
}
