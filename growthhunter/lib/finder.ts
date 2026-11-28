import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getClient, MODEL, FALLBACK_BETA } from "./ai";
import { PRODUCT } from "./client-config";
import { getVertical, type Vertical } from "./verticals";
import { q, normalizeEmail, normalizePhone } from "./db";

// Outbound prospect finder. Searches the public web for Israeli businesses that show
// a concrete, current need for group posting (typically: they are hiring someone to
// post in Facebook groups), scores them with evidence, and drafts a ONE-TIME message
// asking for permission to present the product. Nothing is sent automatically:
// every prospect needs human approval in the dashboard.

const Prospect = z.object({
  business_name: z.string().min(1),
  city: z.string().nullable(),
  website: z.string().nullable(),
  contact_phone: z.string().nullable(),
  contact_email: z.string().nullable(),
  contact_url: z.string().nullable(),
  evidence_url: z.string(),
  evidence_text: z.string(),
  score: z.number().int().min(0).max(100),
  reason: z.string(),
  draft_message: z.string(),
});
type Prospect = z.infer<typeof Prospect>;
const Report = z.object({ prospects: z.array(Prospect) });

const nullableStr = { type: ["string", "null"] };

const REPORT_TOOL: Anthropic.Beta.BetaTool = {
  name: "report_prospects",
  description: "Report the final list of qualified prospects. Call exactly once, at the end.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["prospects"],
    properties: {
      prospects: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "business_name", "city", "website", "contact_phone", "contact_email", "contact_url",
            "evidence_url", "evidence_text", "score", "reason", "draft_message",
          ],
          properties: {
            business_name: { type: "string", description: "Business name as published" },
            city: { ...nullableStr, description: "City/area if known" },
            website: { ...nullableStr, description: "Business website if found" },
            contact_phone: { ...nullableStr, description: "A BUSINESS phone the business itself published for contact, else null" },
            contact_email: { ...nullableStr, description: "A BUSINESS email the business itself published, else null" },
            contact_url: { ...nullableStr, description: "Contact page / job-ad apply link, else null" },
            evidence_url: { type: "string", description: "URL of the page proving the need (e.g. the job ad)" },
            evidence_text: { type: "string", description: "Short quote/summary from the evidence page (Hebrew ok)" },
            score: { type: "integer", description: "0-100 fit score, see rubric" },
            reason: { type: "string", description: "One Hebrew sentence: why this business fits" },
            draft_message: { type: "string", description: "The one-time Hebrew permission-request message" },
          },
        },
      },
    },
  },
};

const SYSTEM = `You are a B2B research assistant for ${PRODUCT.name} (${PRODUCT.hebrewName}), an Israeli SaaS: ${PRODUCT.oneLiner}
Prices: ${PRODUCT.plans.map((p) => `${p.name} ${p.monthly} ILS/month`).join(", ")}. ${PRODUCT.trial}.

Your job: find REAL Israeli businesses with a concrete, current need for automated Facebook-group posting, using web search. The strongest signal is a business that is hiring (job ad, recent) someone whose job includes posting/distributing content in Facebook groups (e.g. "פרסום בקבוצות", "הפצת משרות", "פרסום נכסים"). Other valid signals: a business publicly describing that it publishes many listings in groups.

Rules:
- Only include businesses you actually found on a page you saw. Never invent names, phones, emails or URLs.
- Contact details: only business contact details the business itself published (website, business page, job ad). If the only contact in a job ad is clearly a private individual's personal number, set contact_phone to null and use contact_url instead.
- Skip job boards / recruiting platforms themselves, and skip RoboPostim and its competitors.
- Prefer recent evidence (this year). Mention the date in evidence_text if visible.
- Scoring rubric: 80-100 = hiring now specifically for group posting / clearly posts many items daily; 60-79 = strong indirect evidence; 40-59 = plausible fit, weak evidence; below 40 = don't include.
- draft_message (Hebrew, max ~450 chars): a polite ONE-TIME message to the business asking PERMISSION to send details. It must: say who is writing (נציג של רובו פוסטים), reference the specific evidence (e.g. "ראיתי שאתם מגייסים מישהו לפרסום בקבוצות"), give one sentence of value (the software can do much of the manual posting, without promising to replace the employee), ask if it's OK to send details / a free trial, and end with "אם לא רלוונטי, השיבו 'הסר' ולא נפנה שוב." No pricing pressure, no exaggerated claims.
- Return between 0 and 10 prospects. Quality over quantity.
- When done, call report_prospects exactly once.`;

export interface FinderRunResult {
  runId: string;
  found: number;
  added: number;
  prospects: Prospect[];
}

function dedupeKey(p: Prospect): string {
  const domain = (p.website ?? "")
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];
  if (domain) return `d:${domain}`;
  const phone = normalizePhone(p.contact_phone);
  if (phone) return `p:${phone}`;
  return `n:${p.business_name.toLowerCase().replace(/\s+/g, " ").trim()}|${(p.city ?? "").trim()}`;
}

export async function runFinder(opts: { vertical?: string; city?: string; query?: string }): Promise<FinderRunResult> {
  const v: Vertical | undefined = getVertical(opts.vertical);
  const queries = opts.query?.trim() ? [opts.query.trim()] : v?.finderQueries ?? [];
  const where = opts.city?.trim() ? ` Focus on the area: ${opts.city.trim()}.` : "";

  // Skip businesses we already have, so each run finds new ones.
  const known = await q<{ business_name: string }>(
    "SELECT business_name FROM prospects ORDER BY created_at DESC LIMIT 150",
  );

  const userMsg = `Target audience: ${v ? `${v.name} (${v.slug})` : "any fitting Israeli business"}.${where}
Suggested search queries (Hebrew; adapt and add your own):
${queries.map((x) => `- ${x}`).join("\n") || "- דרוש/ה לפרסום בקבוצות פייסבוק"}
${known.length ? `Already known - do not include again: ${known.map((k) => k.business_name).join(", ")}` : ""}
Research, then call report_prospects.`;

  const run = await q<{ id: string }>(
    "INSERT INTO finder_runs (vertical, query) VALUES ($1, $2) RETURNING id",
    [v?.slug ?? null, queries.join(" | ").slice(0, 1000)],
  );
  const runId = run[0].id;

  try {
    const prospects = await research(userMsg);
    let added = 0;
    for (const p of prospects) {
      if (p.score < 40) continue;
      const rows = await q<{ id: string }>(
        `INSERT INTO prospects (dedupe_key, business_name, vertical, city, website, contact_phone, contact_email,
           contact_url, evidence_url, evidence_text, score, reason, draft_message, found_query)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
        [
          dedupeKey(p), p.business_name.slice(0, 160), v?.slug ?? null, p.city, p.website,
          p.contact_phone, normalizeEmail(p.contact_email), p.contact_url, p.evidence_url,
          p.evidence_text.slice(0, 1500), p.score, p.reason.slice(0, 500), p.draft_message.slice(0, 1200),
          queries[0] ?? null,
        ],
      );
      if (rows.length) added++;
    }
    await q("UPDATE finder_runs SET found = $2, added = $3 WHERE id = $1", [runId, prospects.length, added]);
    return { runId, found: prospects.length, added, prospects };
  } catch (e) {
    await q("UPDATE finder_runs SET error = $2 WHERE id = $1", [runId, String(e).slice(0, 500)]);
    throw e;
  }
}

async function research(userMsg: string): Promise<Prospect[]> {
  const client = getClient();
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: userMsg }];
  const tools: Anthropic.Beta.BetaToolUnion[] = [
    { type: "web_search_20260209", name: "web_search", max_uses: 8, user_location: { type: "approximate", country: "IL" } },
    { type: "web_fetch_20260209", name: "web_fetch", max_uses: 6 },
    REPORT_TOOL,
  ];

  for (let i = 0; i < 8; i++) {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: SYSTEM,
      tools,
      messages,
    });
    const msg = await stream.finalMessage();
    messages.push({ role: "assistant", content: msg.content });

    if (msg.stop_reason === "refusal") throw new Error("finder_refused");
    if (msg.stop_reason === "pause_turn") continue;

    const report = msg.content.find(
      (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use" && b.name === "report_prospects",
    );
    if (report) {
      const parsed = Report.safeParse(report.input);
      if (parsed.success) return parsed.data.prospects;
      messages.push({
        role: "user",
        content: [{ type: "tool_result", tool_use_id: report.id, is_error: true, content: `Invalid: ${parsed.error.message}` }],
      });
      continue;
    }
    // Finished without reporting: nudge once more.
    messages.push({ role: "user", content: "Please call report_prospects now with what you found (an empty list is fine)." });
  }
  throw new Error("finder_no_report");
}
