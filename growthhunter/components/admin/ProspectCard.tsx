"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Copy } from "lucide-react";
import type { ProspectRow } from "@/lib/admin-data";
import { STATUS_LABELS, fmtDate } from "./labels";

function waHref(phone: string | null, text: string) {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length < 9) return null;
  const intl = d.startsWith("0") ? "972" + d.slice(1) : d;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function ProspectCard({ p }: { p: ProspectRow }) {
  const router = useRouter();
  const [draft, setDraft] = useState(p.draft_message ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function update(body: Record<string, unknown>) {
    setBusy(true);
    setErr("");
    const res = await fetch(`/api/admin/prospects/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErr(data.error === "opted_out" ? "העסק ביקש לא לפנות אליו" : data.error === "already_contacted" ? "כבר נשלחה פנייה לעסק הזה" : "שגיאה");
      return false;
    }
    router.refresh();
    return true;
  }

  const wa = waHref(p.contact_phone, draft);
  const mail = p.contact_email
    ? `mailto:${p.contact_email}?subject=${encodeURIComponent("שאלה קצרה לגבי פרסום בקבוצות")}&body=${encodeURIComponent(draft)}`
    : null;
  const canSend = p.status === "approved";

  return (
    <article className="card p-4 grid gap-3">
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <div>
          <p className="text-lg font-semibold">{p.business_name}</p>
          <p className="text-sm text-muted">
            {[p.city, p.vertical, fmtDate(p.created_at)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${p.score >= 80 ? "bg-green-100 text-green-800" : p.score >= 60 ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-700"}`}>
            {p.score}
          </span>
          <span className="text-sm text-muted">{STATUS_LABELS[p.status] ?? p.status}</span>
        </div>
      </div>
      {p.reason && <p>{p.reason}</p>}
      {p.evidence_text && (
        <blockquote className="border-s-4 border-brand-soft ps-3 text-sm text-muted">
          {p.evidence_text}
          {p.evidence_url && (
            <a href={p.evidence_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-brand ms-2">
              מקור <ExternalLink size={14} />
            </a>
          )}
        </blockquote>
      )}
      <div className="flex flex-wrap gap-3 text-sm">
        {p.website && <a className="text-brand underline" href={p.website} target="_blank" rel="noopener">אתר</a>}
        {p.contact_url && <a className="text-brand underline" href={p.contact_url} target="_blank" rel="noopener">עמוד קשר</a>}
        {p.contact_phone && <span dir="ltr">{p.contact_phone}</span>}
        {p.contact_email && <span>{p.contact_email}</span>}
      </div>

      {p.status !== "do_not_contact" && p.status !== "rejected" && (
        <>
          <label>
            <span className="label">טיוטת פנייה (חד-פעמית, בבקשת רשות)</span>
            <textarea className="input" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft !== p.draft_message && update({ draft_message: draft })} />
          </label>
          <div className="flex flex-wrap gap-2">
            {p.status === "new" && (
              <>
                <button className="btn btn-primary !py-1.5" disabled={busy} onClick={() => update({ status: "approved", draft_message: draft })}>אשר לפנייה</button>
                <button className="btn btn-ghost !py-1.5" disabled={busy} onClick={() => update({ status: "rejected" })}>דחה</button>
              </>
            )}
            {canSend && (
              <>
                {wa && (
                  <a className="btn btn-primary !py-1.5" href={wa} target="_blank" rel="noopener" onClick={() => update({ status: "contacted", draft_message: draft })}>
                    שלח בוואטסאפ
                  </a>
                )}
                {mail && (
                  <a className="btn btn-primary !py-1.5" href={mail} onClick={() => update({ status: "contacted", draft_message: draft })}>
                    שלח במייל
                  </a>
                )}
                <button className="btn btn-ghost !py-1.5" onClick={() => navigator.clipboard?.writeText(draft)}>
                  <Copy size={16} /> העתק
                </button>
                <button className="btn btn-ghost !py-1.5" disabled={busy} onClick={() => update({ status: "contacted", draft_message: draft })}>סמן שנשלח</button>
              </>
            )}
            {p.status === "contacted" && (
              <>
                <button className="btn btn-primary !py-1.5" disabled={busy} onClick={() => update({ status: "replied" })}>השיבו בחיוב</button>
                <span className="text-sm text-muted self-center">נשלח: {fmtDate(p.contacted_at)}. לא שולחים שוב.</span>
              </>
            )}
            {p.status === "replied" && (
              <button className="btn btn-primary !py-1.5" disabled={busy} onClick={() => update({ status: "converted" })}>הפך ללקוח</button>
            )}
            <button className="btn btn-ghost !py-1.5 ms-auto" disabled={busy} onClick={() => update({ status: "do_not_contact" })}>ביקשו הסרה</button>
          </div>
        </>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </article>
  );
}
