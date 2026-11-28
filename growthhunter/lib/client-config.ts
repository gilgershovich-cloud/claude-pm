// The product we are acquiring customers for. GrowthHunter itself is generic:
// to run it for another SaaS, replace this file (and lib/verticals.ts).
//
// NOTE: prices, limits and trial terms below are as described to us and must be
// verified with the product owner before going live.

export interface Plan {
  id: "basic" | "pro";
  name: string;
  monthly: number; // ILS / month, monthly billing
  yearlyMonthly: number; // ILS / month, yearly billing
  maxPostsPerDay: number | null; // null = not stated
  maxFacebookAccounts: number;
  highlights: string[];
}

export const PRODUCT = {
  name: "RoboPostim",
  hebrewName: "רובו פוסטים",
  tagline: "פרסום אוטומטי בקבוצות פייסבוק",
  oneLiner:
    "מערכת שמפרסמת עבורכם את הפוסטים בקבוצות הפייסבוק הרלוונטיות, לפי לוח זמנים, בלי העתק-הדבק ידני.",
  trial: "שבוע ניסיון חינם, בלי כרטיס אשראי",
  plans: [
    {
      id: "basic",
      name: "בסיסית",
      monthly: 199,
      yearlyMonthly: 169,
      maxPostsPerDay: 100,
      maxFacebookAccounts: 1,
      highlights: ["עד 100 פרסומים ביום", "חשבון פייסבוק אחד", "תזמון פרסומים"],
    },
    {
      id: "pro",
      name: "PRO",
      monthly: 299,
      yearlyMonthly: 249,
      maxPostsPerDay: null,
      maxFacebookAccounts: 5,
      highlights: ["עד 5 חשבונות פייסבוק", "מתאים לסוכנויות ולצוותים", "כל מה שבבסיסית"],
    },
  ] satisfies Plan[],
  // Honest limits the sales agent must communicate.
  caveats: [
    "המערכת חוסכת את העבודה הידנית של הפרסום, אבל לא מבטיחה לידים או מכירות - זה תלוי בתוכן, בקבוצות ובהצעה.",
    "יש לכבד את כללי כל קבוצה ואת תנאי השימוש של פייסבוק. פרסום מהיר מדי של תוכן זהה עלול לגרום להגבלת החשבון, ולכן מומלץ לגוון את הנוסח ולפרסם בקצב סביר.",
  ],
};

export function getPlan(id: Plan["id"]): Plan {
  return PRODUCT.plans.find((p) => p.id === id)!;
}

export const SITE = {
  name: "GrowthHunter",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  // Shown as "talk to a human" if set.
  ownerWhatsapp: process.env.OWNER_WHATSAPP ?? "",
};

/** Build the outbound signup link for a lead. Temporary until a real affiliate link exists. */
export function buildSignupUrl(leadId?: string | null): string {
  const template =
    process.env.SIGNUP_URL ?? "https://www.robopostim.com/?ref={ref}";
  const ref = process.env.REF_CODE ?? "gh";
  return template
    .replaceAll("{ref}", encodeURIComponent(ref))
    .replaceAll("{lead}", encodeURIComponent(leadId ?? ""));
}
