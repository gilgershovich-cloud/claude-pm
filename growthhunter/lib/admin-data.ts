import { q } from "./db";
import type { LeadRow } from "./leads";

export interface Overview {
  visitors30: number;
  pageViews30: number;
  calc30: number;
  generated30: number;
  chats30: number;
  leads30: number;
  consented30: number;
  signupClicks30: number;
  paidCustomers: number;
  mrr: number;
  firstCommissionTotal: number;
  recurringCommissionMonthly: number;
  bySource: { source: string; n: number }[];
  byVertical: { vertical: string; n: number }[];
  byUtm: { utm: string; visitors: number; leads: number }[];
  prospects: { status: string; n: number }[];
}

export async function getOverview(): Promise<Overview> {
  const [ev] = await q<Record<string, number>>(`
    SELECT
      count(DISTINCT visitor_id) FILTER (WHERE type = 'page_view')::int AS visitors,
      count(*) FILTER (WHERE type = 'page_view')::int AS page_views,
      count(DISTINCT visitor_id) FILTER (WHERE type = 'calc')::int AS calc,
      count(*) FILTER (WHERE type = 'generate_post')::int AS generated,
      count(DISTINCT visitor_id) FILTER (WHERE type = 'chat_open')::int AS chats,
      count(*) FILTER (WHERE type = 'signup_click')::int AS signup_clicks
    FROM events WHERE created_at > now() - interval '30 days'`);
  const [ld] = await q<Record<string, number>>(`
    SELECT count(*)::int AS leads, count(*) FILTER (WHERE consent_marketing)::int AS consented
    FROM leads WHERE created_at > now() - interval '30 days'`);
  const [dl] = await q<Record<string, string | number>>(`
    SELECT count(*)::int AS paid,
      coalesce(sum(monthly_amount), 0)::float AS mrr,
      coalesce(sum(first_commission), 0)::float AS first_total,
      coalesce(sum(recurring_commission), 0)::float AS recurring
    FROM deals WHERE status = 'active'`);
  const bySource = await q<{ source: string; n: number }>(
    "SELECT source, count(*)::int AS n FROM leads GROUP BY source ORDER BY n DESC",
  );
  const byVertical = await q<{ vertical: string; n: number }>(
    "SELECT coalesce(vertical, 'כללי') AS vertical, count(*)::int AS n FROM leads GROUP BY 1 ORDER BY n DESC",
  );
  const byUtm = await q<{ utm: string; visitors: number; leads: number }>(`
    WITH v AS (
      SELECT coalesce(utm_source, 'ישיר') AS utm, count(DISTINCT visitor_id)::int AS visitors
      FROM events WHERE type = 'page_view' AND created_at > now() - interval '30 days' GROUP BY 1
    ), l AS (
      SELECT coalesce(utm_source, 'ישיר') AS utm, count(*)::int AS leads
      FROM leads WHERE created_at > now() - interval '30 days' GROUP BY 1
    )
    SELECT coalesce(v.utm, l.utm) AS utm, coalesce(v.visitors, 0) AS visitors, coalesce(l.leads, 0) AS leads
    FROM v FULL JOIN l ON v.utm = l.utm ORDER BY visitors DESC LIMIT 12`);
  const prospects = await q<{ status: string; n: number }>(
    "SELECT status, count(*)::int AS n FROM prospects GROUP BY status",
  );
  return {
    visitors30: ev?.visitors ?? 0,
    pageViews30: ev?.page_views ?? 0,
    calc30: ev?.calc ?? 0,
    generated30: ev?.generated ?? 0,
    chats30: ev?.chats ?? 0,
    signupClicks30: ev?.signup_clicks ?? 0,
    leads30: ld?.leads ?? 0,
    consented30: ld?.consented ?? 0,
    paidCustomers: Number(dl?.paid ?? 0),
    mrr: Number(dl?.mrr ?? 0),
    firstCommissionTotal: Number(dl?.first_total ?? 0),
    recurringCommissionMonthly: Number(dl?.recurring ?? 0),
    bySource,
    byVertical,
    byUtm,
    prospects,
  };
}

export async function listLeads(limit = 200): Promise<LeadRow[]> {
  return q<LeadRow>(
    `SELECT id, name, phone, email, business_name, vertical, source, status, score, needs,
            consent_marketing, utm_source, utm_campaign, sub_ref, signup_clicked_at, created_at, notes
     FROM leads ORDER BY created_at DESC LIMIT $1`,
    [limit],
  );
}

export interface ProspectRow {
  id: string;
  business_name: string;
  vertical: string | null;
  city: string | null;
  website: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  contact_url: string | null;
  evidence_url: string | null;
  evidence_text: string | null;
  score: number;
  reason: string | null;
  status: string;
  draft_message: string | null;
  contacted_at: string | null;
  created_at: string;
}

export async function listProspects(status?: string): Promise<ProspectRow[]> {
  return q<ProspectRow>(
    `SELECT id, business_name, vertical, city, website, contact_phone, contact_email, contact_url,
            evidence_url, evidence_text, score, reason, status, draft_message, contacted_at, created_at
     FROM prospects WHERE ($1::text IS NULL OR status = $1)
     ORDER BY (status = 'new') DESC, score DESC, created_at DESC LIMIT 300`,
    [status ?? null],
  );
}

export async function listFinderRuns() {
  return q<{ id: string; vertical: string | null; query: string | null; found: number; added: number; error: string | null; created_at: string }>(
    "SELECT id, vertical, query, found, added, error, created_at FROM finder_runs ORDER BY created_at DESC LIMIT 10",
  );
}

export interface ConversationRow {
  id: string;
  vertical: string | null;
  lead_id: string | null;
  turns: number;
  updated_at: string;
  transcript: unknown[];
  lead_name: string | null;
}

export async function listConversations(): Promise<ConversationRow[]> {
  return q<ConversationRow>(
    `SELECT c.id, c.vertical, c.lead_id, c.turns, c.updated_at, c.transcript, l.name AS lead_name
     FROM conversations c LEFT JOIN leads l ON l.id = c.lead_id
     WHERE c.turns > 0 ORDER BY c.updated_at DESC LIMIT 100`,
  );
}

/** Flatten a stored API transcript into readable user/assistant lines (text only). */
export function readableTranscript(transcript: unknown[]): { role: string; text: string }[] {
  const out: { role: string; text: string }[] = [];
  for (const m of transcript as Array<{ role: string; content: unknown }>) {
    if (m.role === "system") continue;
    if (typeof m.content === "string") {
      out.push({ role: m.role, text: m.content });
      continue;
    }
    if (!Array.isArray(m.content)) continue;
    for (const b of m.content as Array<{ type: string; text?: string; name?: string }>) {
      if (b.type === "text" && b.text) out.push({ role: m.role, text: b.text });
      else if (b.type === "tool_use") out.push({ role: "tool", text: `⚙ ${b.name}` });
    }
  }
  return out;
}
