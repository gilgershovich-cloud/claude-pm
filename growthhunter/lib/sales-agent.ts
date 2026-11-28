import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getClient, MODEL, FALLBACK_BETA } from "./ai";
import { PRODUCT } from "./client-config";
import { VERTICALS, getVertical } from "./verticals";
import { calculate } from "./calc";
import { upsertLead, trackEvent, notifyLead } from "./leads";
import { isDatabaseConfigured, q } from "./db";

type Msg = Anthropic.Beta.BetaMessageParam;

// ---------- system prompt (frozen: no per-request values, so it caches) ----------

const plansText = PRODUCT.plans
  .map(
    (p) =>
      `- ${p.name}: ${p.monthly} ₪ לחודש (${p.yearlyMonthly} ₪ לחודש בתשלום שנתי). ${p.highlights.join(", ")}.`,
  )
  .join("\n");

const verticalsText = VERTICALS.map(
  (v) => `- ${v.slug}: ${v.name}. כאבים נפוצים: ${v.pains.join("; ")}.`,
).join("\n");

const SYSTEM = `את/ה נציג/ת מכירות דיגיטלי/ת (בינה מלאכותית) של ${PRODUCT.name} (${PRODUCT.hebrewName}), באתר שלנו.
אם שואלים, אמור/י בפשטות שאת/ה נציג/ה דיגיטלי/ת מבוסס/ת AI ושאפשר לדבר גם עם נציג אנושי.

## המוצר
${PRODUCT.oneLiner}
${PRODUCT.trial}.
חבילות:
${plansText}

מגבלות שחובה לומר בכנות כשזה רלוונטי:
${PRODUCT.caveats.map((c) => `- ${c}`).join("\n")}

אל תמציא/י פיצ'רים, אינטגרציות, מספרי לקוחות, תוצאות או הנחות שלא מופיעים כאן. אם לא יודעים, אמור/י שתבדוק/י ושנציג יחזור.

## קהלים
${verticalsText}

## איך מנהלים את השיחה
1. להבין את העסק: מה התחום, כמה פוסטים בערך ביום/בשבוע, בכמה קבוצות, מי מפרסם היום ובכמה זמן.
2. לכמת: כשיש מספרים, להשתמש בכלי calculate_savings ולהציג את החיסכון בשעות ובשקלים, ואת החבילה המומלצת.
3. להציע את הצעד הבא: שבוע ניסיון חינם. כשהלקוח מוכן, להשתמש ב-get_signup_link ולתת את הקישור.
4. לשמור ליד: אם הלקוח רוצה שיחזרו אליו, או לפני שנותנים קישור, לבקש שם וטלפון. חובה לשאול במפורש אם הוא מסכים שנחזור אליו ונשלח לו הודעות על המוצר. רק אחרי שענה כן, להשתמש ב-save_lead עם consent_marketing=true. אם סירב, אפשר לשמור עם consent_marketing=false רק אם נתן פרטים בעצמו כדי שיחזרו אליו לגבי הפנייה הזו.
5. אם אין התאמה (למשל לא מפרסמים בקבוצות בכלל), להגיד את זה בכנות ולא ללחוץ.

## סגנון
- עברית, קצר וחם, כמו בוואטסאפ: 1-4 משפטים בכל הודעה, שאלה אחת בכל פעם.
- בלי כותרות ובלי רשימות ארוכות. מותר אימוג'י אחד מדי פעם.
- לא ללחוץ, לא להבטיח לידים או מכירות, לא לבקש פרטי אשראי.
- אם המשתמש מבקש להפסיק לקבל הודעות, לאשר ולהפנות לעמוד /unsubscribe.`;

// ---------- tools ----------

const CalcInput = z.object({
  posts_per_day: z.number().min(1).max(1000),
  minutes_per_post: z.number().min(0.5).max(30),
  hourly_value: z.number().min(0).max(2000),
  facebook_accounts: z.number().int().min(1).max(50).optional(),
});

const SaveLeadInput = z.object({
  name: z.string().min(1).max(120),
  phone: z.string().min(7).max(40),
  email: z.string().max(200).optional(),
  business_name: z.string().max(160).optional(),
  vertical: z.string().max(60).optional(),
  needs: z.string().max(1500),
  consent_marketing: z.boolean(),
  fit_score: z.number().int().min(0).max(100),
});

const TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  {
    name: "calculate_savings",
    description:
      "מחשב כמה שעות וכסף בחודש הלקוח מבזבז על פרסום ידני בקבוצות, ואיזו חבילה מתאימה לו. להשתמש כשיש הערכה של פוסטים ביום ודקות לפוסט. אם הלקוח לא נתן שווי שעה, להשתמש ב-80.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        posts_per_day: { type: "number", description: "כמה פרסומים ביום (פוסט × קבוצה)" },
        minutes_per_post: { type: "number", description: "כמה דקות לוקח פרסום אחד ידנית" },
        hourly_value: { type: "number", description: "שווי שעת עבודה בש״ח" },
        facebook_accounts: { type: "integer", description: "כמה חשבונות פייסבוק מפרסמים" },
      },
      required: ["posts_per_day", "minutes_per_post", "hourly_value"],
    },
  },
  {
    name: "save_lead",
    description:
      "שומר את הלקוח כליד כדי שנציג יחזור אליו. להשתמש רק אחרי שהלקוח נתן שם וטלפון. consent_marketing=true רק אם הלקוח אמר במפורש שהוא מסכים שנחזור אליו ונשלח הודעות על המוצר.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
        business_name: { type: "string" },
        vertical: { type: "string", description: `אחד מ: ${VERTICALS.map((v) => v.slug).join(", ")}, או other` },
        needs: { type: "string", description: "סיכום קצר של הצורך, ההיקף וההתנגדויות" },
        consent_marketing: { type: "boolean" },
        fit_score: { type: "integer", description: "0-100: עד כמה העסק מתאים ומוכן לקנות" },
      },
      required: ["name", "phone", "needs", "consent_marketing", "fit_score"],
    },
  },
  {
    name: "get_signup_link",
    description: "מחזיר קישור אישי להרשמה לשבוע ניסיון חינם. להשתמש כשהלקוח רוצה להתחיל.",
    input_schema: { type: "object", properties: {} },
  },
];

// ---------- conversation storage (append-only, so thinking blocks replay unchanged) ----------

const memoryStore = new Map<string, { transcript: Msg[]; leadId: string | null; vertical: string | null }>();

interface ConvState {
  id: string;
  transcript: Msg[];
  leadId: string | null;
  vertical: string | null;
}

async function loadConversation(
  id: string | null,
  visitorId: string | null,
  vertical: string | null,
): Promise<ConvState> {
  if (isDatabaseConfigured()) {
    if (id) {
      const rows = await q<{ id: string; transcript: Msg[]; lead_id: string | null; vertical: string | null }>(
        "SELECT id, transcript, lead_id, vertical FROM conversations WHERE id = $1",
        [id],
      );
      if (rows[0]) return { id: rows[0].id, transcript: rows[0].transcript, leadId: rows[0].lead_id, vertical: rows[0].vertical };
    }
    const rows = await q<{ id: string }>(
      "INSERT INTO conversations (visitor_id, vertical) VALUES ($1, $2) RETURNING id",
      [visitorId, vertical],
    );
    return { id: rows[0].id, transcript: [], leadId: null, vertical };
  }
  if (id && memoryStore.has(id)) return { id, ...memoryStore.get(id)! };
  const newId = crypto.randomUUID();
  memoryStore.set(newId, { transcript: [], leadId: null, vertical });
  return { id: newId, transcript: [], leadId: null, vertical };
}

async function saveConversation(c: ConvState): Promise<void> {
  const userTurns = c.transcript.filter((m) => m.role === "user" && typeof m.content === "string").length;
  if (isDatabaseConfigured()) {
    await q(
      "UPDATE conversations SET transcript = $2, lead_id = $3, turns = $4, updated_at = now() WHERE id = $1",
      [c.id, JSON.stringify(c.transcript), c.leadId, userTurns],
    );
  } else {
    memoryStore.set(c.id, { transcript: c.transcript, leadId: c.leadId, vertical: c.vertical });
  }
}

export const MAX_USER_TURNS = 30;

export function countUserTurns(transcript: Msg[]): number {
  return transcript.filter((m) => m.role === "user" && typeof m.content === "string").length;
}

// ---------- the agent loop ----------

export type ChatEvent =
  | { t: "conv"; id: string }
  | { t: "text"; d: string }
  | { t: "tool"; name: string }
  | { t: "signup"; url: string }
  | { t: "lead"; id: string }
  | { t: "error"; message: string }
  | { t: "done" };

export interface ChatContext {
  conversationId: string | null;
  visitorId: string | null;
  vertical: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  subRef: string | null;
  siteUrl: string;
}

export async function runSalesTurn(
  ctx: ChatContext,
  userText: string,
  emit: (e: ChatEvent) => void,
): Promise<void> {
  const conv = await loadConversation(ctx.conversationId, ctx.visitorId, ctx.vertical);
  emit({ t: "conv", id: conv.id });

  if (countUserTurns(conv.transcript) >= MAX_USER_TURNS) {
    emit({ t: "text", d: "השיחה ארוכה מאוד, אז הכי טוב שנציג יחזור אליך. השאר/י טלפון בטופס למטה 🙏" });
    emit({ t: "done" });
    return;
  }

  const isFirst = conv.transcript.length === 0;
  conv.transcript.push({ role: "user", content: userText });
  // Page context goes in as a mid-conversation system message on the first turn only,
  // appended after it (never edited later), so the cached prefix and thinking stay valid.
  const v = getVertical(conv.vertical);
  if (isFirst && v) {
    conv.transcript.push({
      role: "system",
      content: `הגולש הגיע מעמוד הנחיתה של ${v.name} (${v.slug}). התאם/י את הדוגמאות לתחום הזה, אבל ודא/י שזה באמת התחום שלו.`,
    });
  }

  const client = getClient();
  let jsonRetries = 0;

  for (let i = 0; i < 6; i++) {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low" },
      cache_control: { type: "ephemeral" },
      system: SYSTEM,
      tools: TOOLS,
      messages: conv.transcript,
    });
    stream.on("text", (d) => emit({ t: "text", d }));

    let msg: Anthropic.Beta.BetaMessage;
    try {
      msg = await stream.finalMessage();
      jsonRetries = 0;
    } catch (err) {
      if (err instanceof Anthropic.APIError || jsonRetries++ >= 2) throw err;
      continue; // unparseable streamed tool input or dropped connection: re-issue the turn
    }

    conv.transcript.push({ role: "assistant", content: msg.content });

    if (msg.stop_reason === "refusal") {
      emit({ t: "text", d: "\nאני לא יכול/ה לעזור בזה, אבל אשמח לענות על שאלות לגבי רובו פוסטים." });
      break;
    }
    if (msg.stop_reason === "pause_turn") continue;

    const toolUses = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (toolUses.length === 0) break;
    if (msg.stop_reason === "max_tokens") {
      // Drop the truncated tool call: answer it with an error so the transcript stays valid.
      conv.transcript.push({
        role: "user",
        content: toolUses.map((t) => ({
          type: "tool_result" as const,
          tool_use_id: t.id,
          is_error: true,
          content: "tool input was truncated; try again with shorter input",
        })),
      });
      continue;
    }

    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const tu of toolUses) {
      emit({ t: "tool", name: tu.name });
      results.push(await runTool(tu, conv, ctx, emit));
    }
    conv.transcript.push({ role: "user", content: results });
  }

  await saveConversation(conv);
  emit({ t: "done" });
}

async function runTool(
  tu: Anthropic.Beta.BetaToolUseBlock,
  conv: ConvState,
  ctx: ChatContext,
  emit: (e: ChatEvent) => void,
): Promise<Anthropic.Beta.BetaToolResultBlockParam> {
  const err = (content: string): Anthropic.Beta.BetaToolResultBlockParam => ({
    type: "tool_result",
    tool_use_id: tu.id,
    is_error: true,
    content,
  });
  const ok = (content: unknown): Anthropic.Beta.BetaToolResultBlockParam => ({
    type: "tool_result",
    tool_use_id: tu.id,
    content: typeof content === "string" ? content : JSON.stringify(content),
  });

  try {
    switch (tu.name) {
      case "calculate_savings": {
        const p = CalcInput.safeParse(tu.input);
        if (!p.success) return err(`INVALID_INPUT: ${p.error.message}`);
        const r = calculate({
          postsPerDay: p.data.posts_per_day,
          minutesPerPost: p.data.minutes_per_post,
          hourlyValue: p.data.hourly_value,
          facebookAccounts: p.data.facebook_accounts,
        });
        if (isDatabaseConfigured()) {
          await trackEvent({ type: "chat_calc", visitorId: ctx.visitorId, vertical: conv.vertical, meta: r }).catch(() => {});
        }
        return ok({
          hours_per_month: r.hoursPerMonth,
          value_per_month_ils: r.valuePerMonth,
          recommended_plan: r.recommendedPlan.name,
          plan_cost_ils: r.planCost,
          net_savings_ils: r.netSavings,
          roi_multiple: r.roiMultiple,
          reason: r.reason,
          note: "אומדן בלבד, תלוי בכמה מהעבודה המערכת באמת מחליפה.",
        });
      }
      case "save_lead": {
        const p = SaveLeadInput.safeParse(tu.input);
        if (!p.success) return err(`INVALID_INPUT: ${p.error.message}`);
        if (!isDatabaseConfigured()) return err("lead storage is not configured; ask the user to use the contact form");
        const d = p.data;
        const lead = await upsertLead({
          name: d.name,
          phone: d.phone,
          email: d.email,
          businessName: d.business_name,
          vertical: getVertical(d.vertical) ? d.vertical : conv.vertical,
          source: "chat",
          needs: d.needs,
          consentMarketing: d.consent_marketing,
          visitorId: ctx.visitorId,
          utmSource: ctx.utmSource,
          utmCampaign: ctx.utmCampaign,
          subRef: ctx.subRef,
          score: d.fit_score,
        });
        conv.leadId = lead.id;
        emit({ t: "lead", id: lead.id });
        await trackEvent({ type: "lead", visitorId: ctx.visitorId, leadId: lead.id, vertical: conv.vertical, meta: { source: "chat" } }).catch(() => {});
        await notifyLead({ id: lead.id, source: "chat", name: d.name, phone: d.phone, needs: d.needs, score: d.fit_score, consent: d.consent_marketing, conversation: conv.id });
        return ok({ saved: true, lead_id: lead.id });
      }
      case "get_signup_link": {
        const params = new URLSearchParams({ c: conv.id });
        if (conv.leadId) params.set("l", conv.leadId);
        const url = `${ctx.siteUrl}/go?${params}`;
        emit({ t: "signup", url });
        return ok({ url });
      }
      default:
        return err(`unknown tool ${tu.name}`);
    }
  } catch (e) {
    console.error("[sales-agent] tool failed", tu.name, e);
    return err("tool failed, continue without it");
  }
}
