import { isAdmin } from "@/lib/admin-auth";
import { q, isOptedOut, normalizePhone, normalizeEmail } from "@/lib/db";
import { readJson, str, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = new Set(["new", "approved", "contacted", "replied", "converted", "rejected", "do_not_contact"]);

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return json({ error: "unauthorized" }, 401);
  const { id } = await ctx.params;
  const body = await readJson(req);
  const status = str(body?.status, 30);
  const draft = typeof body?.draft_message === "string" ? body.draft_message.slice(0, 1200) : null;
  if (status && !STATUSES.has(status)) return json({ error: "bad_status" }, 422);

  const rows = await q<{ contact_phone: string | null; contact_email: string | null; status: string }>(
    "SELECT contact_phone, contact_email, status FROM prospects WHERE id = $1",
    [id],
  );
  const p = rows[0];
  if (!p) return json({ error: "not_found" }, 404);

  // One-time outreach only: never mark contacted twice, never contact opted-out businesses.
  if (status === "contacted") {
    if (p.status === "contacted" || p.status === "replied" || p.status === "converted") {
      return json({ error: "already_contacted" }, 409);
    }
    if (p.status === "do_not_contact" || (await isOptedOut(normalizePhone(p.contact_phone), normalizeEmail(p.contact_email)))) {
      return json({ error: "opted_out" }, 409);
    }
  }

  await q(
    `UPDATE prospects SET
       status = COALESCE($2, status),
       draft_message = COALESCE($3, draft_message),
       contacted_at = CASE WHEN $2 = 'contacted' THEN now() ELSE contacted_at END,
       updated_at = now()
     WHERE id = $1`,
    [id, status, draft],
  );
  if (status === "do_not_contact") {
    const c = normalizePhone(p.contact_phone) ?? normalizeEmail(p.contact_email);
    if (c) await q("INSERT INTO optouts (contact, source) VALUES ($1, 'admin') ON CONFLICT DO NOTHING", [c]);
  }
  return json({ ok: true });
}
