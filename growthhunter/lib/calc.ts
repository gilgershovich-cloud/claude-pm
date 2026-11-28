import { PRODUCT, type Plan } from "./client-config";

export interface CalcInput {
  postsPerDay: number;
  minutesPerPost: number;
  workDaysPerMonth?: number;
  hourlyValue: number; // ILS
  facebookAccounts?: number;
}

export interface CalcResult {
  hoursPerMonth: number;
  valuePerMonth: number;
  recommendedPlan: Plan;
  planCost: number; // monthly billing
  netSavings: number;
  roiMultiple: number; // value / cost
  reason: string;
}

const clamp = (n: number, lo: number, hi: number) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;

export function recommendPlan(postsPerDay: number, accounts: number): { plan: Plan; reason: string } {
  const [basic, pro] = PRODUCT.plans;
  if (accounts > basic.maxFacebookAccounts) {
    return { plan: pro, reason: `צריך ${accounts} חשבונות פייסבוק, ו-PRO תומכת בעד ${pro.maxFacebookAccounts}.` };
  }
  if (basic.maxPostsPerDay !== null && postsPerDay > basic.maxPostsPerDay) {
    return { plan: pro, reason: `יותר מ-${basic.maxPostsPerDay} פרסומים ביום חורג מהחבילה הבסיסית.` };
  }
  return { plan: basic, reason: "חשבון אחד ועד 100 פרסומים ביום מתאימים לחבילה הבסיסית." };
}

export function calculate(input: CalcInput): CalcResult {
  const posts = clamp(input.postsPerDay, 1, 1000);
  const minutes = clamp(input.minutesPerPost, 0.5, 30);
  const days = clamp(input.workDaysPerMonth ?? 22, 1, 31);
  const rate = clamp(input.hourlyValue, 0, 2000);
  const accounts = clamp(Math.round(input.facebookAccounts ?? 1), 1, 50);

  const hoursPerMonth = (posts * minutes * days) / 60;
  const valuePerMonth = hoursPerMonth * rate;
  const { plan, reason } = recommendPlan(posts, accounts);
  const planCost = plan.monthly;
  return {
    hoursPerMonth: Math.round(hoursPerMonth * 10) / 10,
    valuePerMonth: Math.round(valuePerMonth),
    recommendedPlan: plan,
    planCost,
    netSavings: Math.round(valuePerMonth - planCost),
    roiMultiple: planCost > 0 ? Math.round((valuePerMonth / planCost) * 10) / 10 : 0,
    reason,
  };
}
