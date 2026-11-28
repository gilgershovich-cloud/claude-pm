import { trackEvent } from "@/lib/leads";
import { isDatabaseConfigured } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { readJson, str } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES = new Set(["page_view", "calc", "chat_open", "generator_open", "cta_click"]);

export async function POST(req: Request) {
  const body = await readJson(req);
  const type = str(body?.type, 40);
  if (!type || !TYPES.has(type) || !isDatabaseConfigured()) return new Response(null, { status: 204 });
  if (!rateLimit(`track:${clientIp(req)}`, 120, 60 * 60 * 1000)) return new Response(null, { status: 204 });
  await trackEvent({
    type,
    visitorId: str(body?.visitorId, 80),
    path: str(body?.path, 300),
    vertical: str(body?.vertical, 60),
    utmSource: str(body?.utmSource, 80),
    utmCampaign: str(body?.utmCampaign, 120),
    meta: body?.meta && typeof body.meta === "object" ? body.meta : null,
  }).catch((e) => console.error("[track]", e));
  return new Response(null, { status: 204 });
}
