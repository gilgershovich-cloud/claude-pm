"use client";

import { useState } from "react";
import { getAttribution } from "@/lib/attribution";

type Status = "idle" | "sending" | "done" | "error";

export function LeadForm({
  source = "form",
  vertical,
  calc,
  title = "רוצים שנחזור אליכם?",
  compact = false,
}: {
  source?: "form" | "calculator" | "post_generator";
  vertical?: string;
  calc?: unknown;
  title?: string;
  compact?: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [signupUrl, setSignupUrl] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          phone: f.get("phone"),
          businessName: f.get("businessName"),
          needs: f.get("needs"),
          website: f.get("website"),
          consent: f.get("consent") === "on",
          source,
          vertical,
          calc,
          ...getAttribution(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error === "missing_fields" ? "נא למלא שם וטלפון תקין" : "משהו השתבש, נסו שוב בעוד רגע");
        setStatus("error");
        return;
      }
      setSignupUrl(data.signupUrl ?? null);
      setStatus("done");
    } catch {
      setError("אין חיבור, נסו שוב");
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="card p-6 text-center">
        <p className="text-xl font-semibold">תודה! קיבלנו את הפרטים 🙌</p>
        <p className="text-muted mt-1">נחזור אליכם בהקדם. בינתיים אפשר כבר להתחיל:</p>
        {signupUrl && (
          <a href={signupUrl} className="btn btn-primary mt-4">
            להתחיל שבוע ניסיון חינם
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card p-5 sm:p-6 grid gap-3">
      <p className="text-lg font-semibold">{title}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">שם</span>
          <input name="name" required className="input" autoComplete="name" />
        </label>
        <label>
          <span className="label">טלפון</span>
          <input name="phone" required className="input" inputMode="tel" autoComplete="tel" dir="ltr" />
        </label>
      </div>
      {!compact && (
        <>
          <label>
            <span className="label">שם העסק (לא חובה)</span>
            <input name="businessName" className="input" autoComplete="organization" />
          </label>
          <label>
            <span className="label">מה אתם מפרסמים היום ובכמה קבוצות? (לא חובה)</span>
            <textarea name="needs" rows={2} className="input" />
          </label>
        </>
      )}
      {/* honeypot */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex items-start gap-2 text-sm text-muted">
        <input type="checkbox" name="consent" className="mt-1" />
        <span>אני מאשר/ת לקבל פנייה והודעות שיווקיות לגבי רובו פוסטים בטלפון, בוואטסאפ ובמייל. אפשר להסיר בכל עת.</span>
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn btn-primary" disabled={status === "sending"}>
        {status === "sending" ? "שולח..." : "שלחו"}
      </button>
      <p className="text-xs text-muted">
        נשתמש בפרטים כדי לחזור אליכם לגבי הפנייה הזו. <a className="underline" href="/privacy">מדיניות פרטיות</a>
      </p>
    </form>
  );
}
