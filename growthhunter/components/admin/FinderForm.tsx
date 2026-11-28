"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function FinderForm({ verticals, aiReady }: { verticals: { slug: string; name: string }[]; aiReady: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  return (
    <form
      className="card p-4 grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setMsg("מחפש עסקים ברשת... זה לוקח 1-3 דקות");
        try {
          const res = await fetch("/api/admin/finder", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ vertical: f.get("vertical"), city: f.get("city"), query: f.get("query") }),
          });
          const data = await res.json().catch(() => ({}));
          setMsg(res.ok ? `נמצאו ${data.found}, נוספו ${data.added} חדשים` : `שגיאה: ${data.detail ?? data.error ?? res.status}`);
          router.refresh();
        } catch {
          setMsg("החיבור נקטע. בדקו את רשימת הריצות.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="font-semibold">חיפוש עסקים עם צורך מוכח</p>
      <p className="text-xs text-muted">הסוכן מחפש ברשת עסקים שמגייסים עובד לפרסום בקבוצות, מדרג אותם עם מקור, ומנסח פנייה. שום דבר לא נשלח בלי אישור שלך.</p>
      <label>
        <span className="label">תחום</span>
        <select name="vertical" className="input">
          {verticals.map((v) => (<option key={v.slug} value={v.slug}>{v.name}</option>))}
        </select>
      </label>
      <label>
        <span className="label">אזור (לא חובה)</span>
        <input name="city" className="input" placeholder="למשל: חיפה והקריות" />
      </label>
      <label>
        <span className="label">שאילתה משלך (לא חובה)</span>
        <input name="query" className="input" placeholder="דרושה מפרסמת לקבוצות" />
      </label>
      <button className="btn btn-primary" disabled={busy || !aiReady}>
        <Search size={18} /> {busy ? "מחפש..." : "הרץ חיפוש"}
      </button>
      {!aiReady && <p className="text-xs text-warn">צריך להגדיר ANTHROPIC_API_KEY.</p>}
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
