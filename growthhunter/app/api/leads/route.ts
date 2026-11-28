import { upsertLead, trackEvent, notifyLead } from "@/lib/leads";
import { isDatabaseConfigured, normalizePhone } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { readJson, str, json } from "@/lib/http";
import { buildSignupUrl } from "@/lib/client-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SOURCES = new Set(["form", "calculator", "post_generator"]);

export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body) return json({ error: "invalid_json" }, 400);
  if (str(body.website)) return json({ ok: true }); // honeypot

  const name = str(body.name, 120);
  const phone = str(body.phone, 40);
  if (!name || !phone || !normalizePhone(phone)) return json({ error: "missing_fields" }, 422);
  if (!rateLimit(`lead:${clientIp(req)}`, 10, 60 * 60 * 1000)) return json({ error: "rate_limited" }, 429);
  if (!isDatabaseConfigured()) return json({ error: "not_configured" }, 503);

  const source = SOURCES.has(String(body.source)) ? (body.source as "form") : "form";
  try {
    const lead = await upsertLead({
      name,
      phone,
      email: str(body.email, 200),
      businessName: str(body.businessName, 160),
      vertical: str(body.vertical, 60),
      source,
      needs: str(body.needs, 1500),
      calc: body.calc ?? null,
      consentMarketing: body.consent === true,
      visitorId: str(body.visitorId, 80),
      utmSource: str(body.utmSource, 80),
      utmMedium: str(body.utmMedium, 80),
      utmCampaign: str(body.utmCampaign, 120),
      subRef: str(body.subRef, 60),
    });
    await trackEvent({ type: "lead", visitorId: str(body.visitorId, 80), leadId: lead.id, vertical: str(body.vertical, 60), utmSource: str(body.utmSource, 80), utmCampaign: str(body.utmCampaign, 120), meta: { source } }).catch(() => {});
    await notifyLead({ id: lead.id, source, name, phone, vertical: body.vertical, needs: body.needs, consent: body.consent === true });
    return json({ ok: true, leadId: lead.id, signupUrl: `/go?l=${lead.id}`, directSignupUrl: buildSignupUrl(lead.id) });
  } catch (err) {
    console.error("[leads] save failed", err);
    return json({ error: "save_failed" }, 502);
  }
}
