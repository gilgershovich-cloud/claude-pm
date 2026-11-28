import { isAdmin } from "@/lib/admin-auth";
import { q } from "@/lib/db";
import { readJson, str, json } from "@/lib/http";
import { getPlan } from "@/lib/client-config";
import { commissionFor } from "@/lib/commission";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Record a paying customer (manually, until conversion data comes from the product).
export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "unauthorized" }, 401);
  const body = await readJson(req);
  const leadId = str(body?.leadId, 64);
  const planId = body?.plan === "pro" ? "pro" : "basic";
  const billing = body?.billing === "yearly" ? "yearly" : "monthly";
  if (!leadId) return json({ error: "missing_lead" }, 422);
  const plan = getPlan(planId);
  const monthly = billing === "yearly" ? plan.yearlyMonthly : plan.monthly;
  const c = commissionFor(monthly);
  await q(
    `INSERT INTO deals (lead_id, plan, monthly_amount, first_commission, recurring_commission)
     VALUES ($1, $2, $3, $4, $5)`,
    [leadId, `${planId}-${billing}`, monthly, c.first, c.recurring],
  );
  await q("UPDATE leads SET status = 'paid', updated_at = now() WHERE id = $1", [leadId]);
  return json({ ok: true });
}
