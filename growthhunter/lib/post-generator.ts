import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { getClient, MODEL, FALLBACK_BETA } from "./ai";
import { getVertical } from "./verticals";

// Free lead magnet: turns one offer into several distinct group-post variations.
// Varied wording also lowers the risk of identical-content spam flags.

export const PostRequest = z.object({
  business: z.string().trim().min(2).max(300),
  offer: z.string().trim().min(5).max(1200),
  vertical: z.string().max(60).optional(),
  tone: z.enum(["professional", "friendly", "urgent"]).default("friendly"),
});
export type PostRequest = z.infer<typeof PostRequest>;

const PostResult = z.object({
  variations: z
    .array(
      z.object({
        angle: z.string().describe("הזווית של הגרסה במילים ספורות, למשל: מחיר, דחיפות, סיפור"),
        text: z.string().describe("הפוסט המלא בעברית, מוכן להדבקה"),
      }),
    )
    .describe("5 גרסאות שונות באמת זו מזו"),
  first_comment: z.string().describe("תגובה ראשונה מומלצת לפוסט, למשל עם פרטים נוספים או קריאה לפעולה"),
  tips: z.array(z.string()).describe("2-3 טיפים קצרים לפרסום בקבוצות לפי הכללים"),
});
export type PostResult = z.infer<typeof PostResult>;

const TONES = { professional: "מקצועי ואמין", friendly: "חם וקליל", urgent: "דחוף, עם תחושת הזדמנות" };

export async function generatePosts(req: PostRequest): Promise<PostResult> {
  const v = getVertical(req.vertical);
  const res = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(PostResult) },
    system:
      "את/ה קופירייטר/ית ישראלי/ת שכותב/ת פוסטים לקבוצות פייסבוק. כותבים בעברית טבעית, קצרה וברורה, עם פתיח שתופס את העין ושורת קריאה לפעולה. כל גרסה שונה באמת: פתיח, מבנה וזווית אחרים, לא רק מילים נרדפות. לא ממציאים עובדות, מחירים או הבטחות שלא נמסרו. אפשר אימוג'י אחד-שניים לפוסט. לא כותבים מספרי טלפון שלא נמסרו.",
    messages: [
      {
        role: "user",
        content: `העסק: ${req.business}
${v ? `התחום: ${v.name}\n` : ""}טון: ${TONES[req.tone]}
מה רוצים לפרסם:
${req.offer}

כתוב/י 5 גרסאות לפוסט, תגובה ראשונה מומלצת, ו-2-3 טיפים.`,
      },
    ],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) {
    throw new Error("generation_failed");
  }
  return res.parsed_output;
}
