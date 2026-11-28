import { isAdmin } from "@/lib/admin-auth";
import { q } from "@/lib/db";
import { readJson, str, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES = new Set(["new", "clicked", "contacted", "trial", "paid", "lost", "do_not_contact"]);

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return json({ error: "unauthorized" }, 401);
  const { id } = await ctx.params;
  const body = await readJson(req);
  const status = str(body?.status, 30);
  if (status && !STATUSES.has(status)) return json({ error: "bad_status" }, 422);
  const notes = typeof body?.notes === "string" ? body.notes.slice(0, 4000) : null;
  await q(
    "UPDATE leads SET status = COALESCE($2, status), notes = COALESCE($3, notes), updated_at = now() WHERE id = $1",
    [id, status, notes],
  );
  return json({ ok: true });
}
