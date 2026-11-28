import { runSalesTurn, type ChatEvent } from "@/lib/sales-agent";
import { isAiConfigured } from "@/lib/ai";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { readJson, str, json } from "@/lib/http";
import { SITE } from "@/lib/client-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  if (!isAiConfigured()) return json({ error: "not_configured" }, 503);
  const body = await readJson(req);
  const message = str(body?.message, 2000);
  if (!message) return json({ error: "missing_message" }, 422);

  const ip = clientIp(req);
  if (!rateLimit(`chat:${ip}`, 40, 60 * 60 * 1000) || !rateLimit("chat:global", 2000, 24 * 60 * 60 * 1000)) {
    return json({ error: "rate_limited" }, 429);
  }

  const origin = new URL(req.url).origin;
  const ctx = {
    conversationId: str(body?.conversationId, 64),
    visitorId: str(body?.visitorId, 80),
    vertical: str(body?.vertical, 60),
    utmSource: str(body?.utmSource, 80),
    utmCampaign: str(body?.utmCampaign, 120),
    subRef: str(body?.subRef, 60),
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ? SITE.url : origin,
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: ChatEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        await runSalesTurn(ctx, message, emit);
      } catch (err) {
        console.error("[chat] turn failed", err);
        emit({ t: "error", message: "תקלה זמנית. נסו שוב או השאירו פרטים בטופס." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
