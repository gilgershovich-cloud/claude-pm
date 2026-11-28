// Commission terms as advertised in the sales-rep job ad (35% first sale, 15% recurring,
// "minimum 100 ILS per sale"). The exact meaning of the minimum is unconfirmed:
// we assume a 100 ILS floor on the first commission. Override with env vars once agreed in writing.

const FIRST_RATE = Number(process.env.COMMISSION_FIRST_RATE ?? 0.35);
const RECURRING_RATE = Number(process.env.COMMISSION_RECURRING_RATE ?? 0.15);
const FIRST_MIN = Number(process.env.COMMISSION_FIRST_MIN ?? 100);

export function commissionFor(monthlyAmount: number): { first: number; recurring: number } {
  const first = Math.max(monthlyAmount * FIRST_RATE, FIRST_MIN);
  const recurring = monthlyAmount * RECURRING_RATE;
  return { first: Math.round(first * 100) / 100, recurring: Math.round(recurring * 100) / 100 };
}
