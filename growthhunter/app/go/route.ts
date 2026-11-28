import { buildSignupUrl } from "@/lib/client-config";
import { q, isDatabaseConfigured } from "@/lib/db";
import { trackEvent } from "@/lib/leads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;

// Tracked redirect to the product's signup page, carrying our referral code.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const leadId = url.searchParams.get("l");
  const conv = url.searchParams.get("c");
  const validLead = leadId && UUID.test(leadId) ? leadId : null;

  if (isDatabaseConfigured()) {
    try {
      if (validLead) {
        await q(
          "UPDATE leads SET signup_clicked_at = COALESCE(signup_clicked_at, now()), status = CASE WHEN status = 'new' THEN 'clicked' ELSE status END, updated_at = now() WHERE id = $1",
          [validLead],
        );
      }
      await trackEvent({
        type: "signup_click",
        leadId: validLead,
        utmSource: url.searchParams.get("utm_source"),
        meta: { conversation: conv && UUID.test(conv) ? conv : null, from: url.searchParams.get("from") },
      });
    } catch (e) {
      console.error("[go] tracking failed", e);
    }
  }
  return Response.redirect(buildSignupUrl(validLead), 302);
}
