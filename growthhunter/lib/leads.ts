import { q, normalizePhone, normalizeEmail } from "./db";

export const CONSENT_TEXT =
  "אני מאשר/ת לקבל פנייה והודעות שיווקיות לגבי רובו פוסטים בטלפון, בוואטסאפ ובמייל. אפשר להסיר בכל עת.";

export interface LeadInput {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  businessName?: string | null;
  vertical?: string | null;
  source: "form" | "chat" | "calculator" | "post_generator" | "outbound";
  needs?: string | null;
  calc?: unknown;
  consentMarketing: boolean;
  visitorId?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  subRef?: string | null;
  score?: number | null;
}

export interface LeadRow {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  business_name: string | null;
  vertical: string | null;
  source: string;
  status: string;
  score: number | null;
  needs: string | null;
  consent_marketing: boolean;
  utm_source: string | null;
  utm_campaign: string | null;
  sub_ref: string | null;
  signup_clicked_at: string | null;
  created_at: string;
  notes: string | null;
}

const trim = (s: string | null | undefined, max = 500) => {
  const t = s?.trim();
  return t ? t.slice(0, max) : null;
};

/**
 * Create a lead, or merge into the existing one with the same phone number.
 * Consent is only ever upgraded (false -> true), never silently revoked here.
 */
export async function upsertLead(input: LeadInput): Promise<{ id: string; created: boolean }> {
  const phoneNorm = normalizePhone(input.phone);
  const email = normalizeEmail(input.email);
  if (!phoneNorm && !email) throw new Error("phone_or_email_required");

  const consentAt = input.consentMarketing ? new Date().toISOString() : null;
  const params = [
    trim(input.name, 120),
    trim(input.phone, 40),
    phoneNorm,
    email,
    trim(input.businessName, 160),
    trim(input.vertical, 60),
    input.source,
    trim(input.utmSource, 80),
    trim(input.utmMedium, 80),
    trim(input.utmCampaign, 120),
    trim(input.subRef, 60),
    trim(input.visitorId, 80),
    input.consentMarketing,
    input.consentMarketing ? CONSENT_TEXT : null,
    consentAt,
    trim(input.needs, 2000),
    input.calc ? JSON.stringify(input.calc) : null,
    input.score ?? null,
  ];

  if (phoneNorm) {
    const rows = await q<{ id: string; created: boolean }>(
      `INSERT INTO leads (name, phone, phone_norm, email, business_name, vertical, source,
         utm_source, utm_medium, utm_campaign, sub_ref, visitor_id,
         consent_marketing, consent_text, consent_at, needs, calc, score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       ON CONFLICT (phone_norm) WHERE phone_norm IS NOT NULL DO UPDATE SET
         name = COALESCE(EXCLUDED.name, leads.name),
         email = COALESCE(EXCLUDED.email, leads.email),
         business_name = COALESCE(EXCLUDED.business_name, leads.business_name),
         vertical = COALESCE(EXCLUDED.vertical, leads.vertical),
         visitor_id = COALESCE(EXCLUDED.visitor_id, leads.visitor_id),
         consent_marketing = leads.consent_marketing OR EXCLUDED.consent_marketing,
         consent_text = COALESCE(leads.consent_text, EXCLUDED.consent_text),
         consent_at = COALESCE(leads.consent_at, EXCLUDED.consent_at),
         needs = COALESCE(EXCLUDED.needs, leads.needs),
         calc = COALESCE(EXCLUDED.calc, leads.calc),
         score = GREATEST(COALESCE(EXCLUDED.score, 0), COALESCE(leads.score, 0)),
         updated_at = now()
       RETURNING id, (xmax = 0) AS created`,
      params,
    );
    return rows[0];
  }

  const rows = await q<{ id: string }>(
    `INSERT INTO leads (name, phone, phone_norm, email, business_name, vertical, source,
       utm_source, utm_medium, utm_campaign, sub_ref, visitor_id,
       consent_marketing, consent_text, consent_at, needs, calc, score)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     RETURNING id`,
    params,
  );
  return { id: rows[0].id, created: true };
}

export async function trackEvent(e: {
  type: string;
  visitorId?: string | null;
  leadId?: string | null;
  path?: string | null;
  vertical?: string | null;
  utmSource?: string | null;
  utmCampaign?: string | null;
  meta?: unknown;
}): Promise<void> {
  await q(
    `INSERT INTO events (type, visitor_id, lead_id, path, vertical, utm_source, utm_campaign, meta)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      e.type.slice(0, 40),
      trim(e.visitorId, 80),
      e.leadId ?? null,
      trim(e.path, 300),
      trim(e.vertical, 60),
      trim(e.utmSource, 80),
      trim(e.utmCampaign, 120),
      e.meta ? JSON.stringify(e.meta) : null,
    ],
  );
}

/** Best-effort notification on a new or updated lead. Never throws. */
export async function notifyLead(lead: Record<string, unknown>): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  const hook = process.env.NOTIFY_WEBHOOK_URL;
  if (hook) {
    tasks.push(
      fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "lead", lead }),
      }),
    );
  }
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL_TO;
  if (key && to) {
    tasks.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.NOTIFY_EMAIL_FROM ?? "onboarding@resend.dev",
          to,
          subject: `ליד חדש: ${lead.name ?? lead.phone ?? ""}`,
          text: Object.entries(lead)
            .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v ?? "")}`)
            .join("\n"),
        }),
      }),
    );
  }
  const results = await Promise.allSettled(tasks);
  for (const r of results) if (r.status === "rejected") console.error("[notify]", r.reason);
}
