"use client";

import { useState } from "react";
import { Copy, Check, Sparkles } from "lucide-react";
import { getAttribution, track } from "@/lib/attribution";
import { LeadForm } from "./LeadForm";

interface Result {
  variations: { angle: string; text: string }[];
  first_comment: string;
  tips: string[];
}

export function PostGenerator({ vertical, example }: { vertical?: string; example?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState<number | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    setError("");
    track("generator_open", { vertical });
    try {
      const res = await fetch("/api/generate-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business: f.get("business"),
          offer: f.get("offer"),
          tone: f.get("tone"),
          vertical,
          visitorId: getAttribution().visitorId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          res.status === 429
            ? "הגעתם למגבלת השימוש לשעה הקרובה"
            : res.status === 422
              ? "תארו את העסק ואת מה שרוצים לפרסם (לפחות כמה מילים)"
              : "המחולל לא זמין כרגע, נסו שוב בעוד רגע",
        );
        return;
      }
      setResult(data);
    } catch {
      setError("אין חיבור, נסו שוב");
    } finally {
      setLoading(false);
    }
  }

  async function copy(i: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(i);
      setTimeout(() => setCopied(null), 1500);
    } catch {}
  }

  return (
    <div className="grid gap-5">
      <form onSubmit={submit} className="card p-5 sm:p-6 grid gap-3">
        <label>
          <span className="label">העסק שלכם</span>
          <input name="business" required minLength={2} className="input" placeholder="למשל: משרד תיווך בחיפה" />
        </label>
        <label>
          <span className="label">מה רוצים לפרסם?</span>
          <textarea name="offer" required minLength={5} rows={4} className="input" defaultValue={example} />
        </label>
        <label>
          <span className="label">טון</span>
          <select name="tone" className="input" defaultValue="friendly">
            <option value="friendly">חם וקליל</option>
            <option value="professional">מקצועי</option>
            <option value="urgent">דחוף</option>
          </select>
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn btn-primary" disabled={loading}>
          <Sparkles size={18} />
          {loading ? "כותב 5 גרסאות..." : "צרו לי 5 גרסאות לפוסט"}
        </button>
      </form>

      {result && (
        <div className="grid gap-3">
          {result.variations.map((v, i) => (
            <div key={i} className="card p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-brand bg-brand-soft rounded-full px-2 py-0.5">{v.angle}</span>
                <button className="btn btn-ghost !py-1 !px-2 text-sm" onClick={() => copy(i, v.text)}>
                  {copied === i ? <Check size={16} /> : <Copy size={16} />}
                  {copied === i ? "הועתק" : "העתקה"}
                </button>
              </div>
              <p className="whitespace-pre-line leading-relaxed">{v.text}</p>
            </div>
          ))}
          <div className="card p-4">
            <p className="font-semibold mb-1">תגובה ראשונה מומלצת</p>
            <p className="whitespace-pre-line text-muted">{result.first_comment}</p>
          </div>
          <div className="card p-4">
            <p className="font-semibold mb-1">טיפים</p>
            <ul className="list-disc ps-5 text-muted grid gap-1">
              {result.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl brand-gradient text-white p-5">
            <p className="text-lg font-semibold">עכשיו תנו לרובו פוסטים לפרסם את הגרסאות האלה בקבוצות, אוטומטית.</p>
            <p className="text-white/85 text-sm">גרסאות שונות בכל קבוצה נראות טבעיות יותר ועוזרות להימנע מסימון כספאם.</p>
          </div>
          <LeadForm source="post_generator" vertical={vertical} compact title="רוצים להתחיל לפרסם אותן אוטומטית? נחזור אליכם" />
        </div>
      )}
    </div>
  );
}
