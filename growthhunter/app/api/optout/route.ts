import { q, isDatabaseConfigured, normalizePhone, normalizeEmail } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { readJson, str, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await readJson(req);
  const raw = str(body?.contact, 200);
  const contact = normalizeEmail(raw) ?? normalizePhone(raw);
  if (!contact) return json({ error: "invalid_contact" }, 422);
  if (!rateLimit(`optout:${clientIp(req)}`, 20, 60 * 60 * 1000)) return json({ error: "rate_limited" }, 429);
  if (!isDatabaseConfigured()) return json({ error: "not_configured" }, 503);
  await q("INSERT INTO optouts (contact, source) VALUES ($1, 'web') ON CONFLICT DO NOTHING", [contact]);
  await q(
    "UPDATE leads SET consent_marketing = false, status = 'do_not_contact', updated_at = now() WHERE phone_norm = $1 OR lower(email) = $1",
    [contact],
  );
  await q(
    "UPDATE prospects SET status = 'do_not_contact', updated_at = now() WHERE contact_email = $1 OR regexp_replace(coalesce(contact_phone,''), '\\D', '', 'g') IN ($1, '0' || substr($1, 4))",
    [contact],
  );
  return json({ ok: true });
}
