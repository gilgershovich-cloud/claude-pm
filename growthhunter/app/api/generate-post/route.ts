import { generatePosts, PostRequest } from "@/lib/post-generator";
import { isAiConfigured } from "@/lib/ai";
import { isDatabaseConfigured } from "@/lib/db";
import { trackEvent } from "@/lib/leads";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { readJson, str, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function POST(req: Request) {
  if (!isAiConfigured()) return json({ error: "not_configured" }, 503);
  const body = await readJson(req);
  const parsed = PostRequest.safeParse(body ?? {});
  if (!parsed.success) return json({ error: "invalid_input" }, 422);
  if (!rateLimit(`gen:${clientIp(req)}`, 8, 60 * 60 * 1000) || !rateLimit("gen:global", 500, 24 * 60 * 60 * 1000)) {
    return json({ error: "rate_limited" }, 429);
  }
  try {
    const result = await generatePosts(parsed.data);
    if (isDatabaseConfigured()) {
      await trackEvent({ type: "generate_post", visitorId: str(body?.visitorId, 80), vertical: parsed.data.vertical ?? null, meta: { business: parsed.data.business } }).catch(() => {});
    }
    return json(result);
  } catch (err) {
    console.error("[generate-post]", err);
    return json({ error: "generation_failed" }, 502);
  }
}
