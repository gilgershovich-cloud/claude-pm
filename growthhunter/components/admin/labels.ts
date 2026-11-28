export const STATUS_LABELS: Record<string, string> = {
  new: "חדש",
  clicked: "לחץ להרשמה",
  contacted: "נוצר קשר",
  trial: "בניסיון",
  paid: "משלם",
  lost: "לא רלוונטי",
  do_not_contact: "לא לפנות",
  approved: "מאושר לפנייה",
  replied: "השיב",
  converted: "הומר",
  rejected: "נדחה",
};

export function fmtDate(d: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" });
}
