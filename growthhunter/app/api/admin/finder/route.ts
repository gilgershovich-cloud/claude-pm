import { isAdmin } from "@/lib/admin-auth";
import { runFinder } from "@/lib/finder";
import { isAiConfigured } from "@/lib/ai";
import { isDatabaseConfigured } from "@/lib/db";
import { readJson, str, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "unauthorized" }, 401);
  if (!isAiConfigured() || !isDatabaseConfigured()) return json({ error: "not_configured" }, 503);
  const body = await readJson(req);
  try {
    const r = await runFinder({ vertical: str(body?.vertical, 60) ?? undefined, city: str(body?.city, 80) ?? undefined, query: str(body?.query, 300) ?? undefined });
    return json({ ok: true, found: r.found, added: r.added });
  } catch (err) {
    console.error("[finder]", err);
    return json({ error: "finder_failed", detail: String(err).slice(0, 300) }, 502);
  }
}
