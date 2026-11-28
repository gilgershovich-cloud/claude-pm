"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import type { LeadRow } from "@/lib/leads";
import { STATUS_LABELS, fmtDate } from "./labels";

const LEAD_STATUSES = ["new", "clicked", "contacted", "trial", "paid", "lost", "do_not_contact"];

function waLink(phone: string | null, name: string | null) {
  const d = (phone ?? "").replace(/\D/g, "");
  if (!d) return null;
  const intl = d.startsWith("0") ? "972" + d.slice(1) : d;
  const text = `היי ${name ?? ""}, כאן מרובו פוסטים. קיבלנו את הפנייה שלך באתר 🙂`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function LeadsTable({ leads }: { leads: LeadRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function patch(id: string, body: Record<string, unknown>) {
    setBusy(id);
    await fetch(`/api/admin/leads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setBusy(null);
    router.refresh();
  }

  async function markPaid(id: string) {
    const plan = prompt("איזו חבילה? basic / pro", "basic");
    if (!plan) return;
    const billing = prompt("חיוב: monthly / yearly", "monthly");
    if (!billing) return;
    setBusy(id);
    await fetch("/api/admin/deals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId: id, plan, billing }) });
    setBusy(null);
    router.refresh();
  }

  if (!leads.length) return <p className="card p-5 text-muted">עוד אין לידים.</p>;

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-muted bg-paper">
          <tr>
            <th className="text-start p-2">נוצר</th><th className="text-start p-2">שם / עסק</th><th className="text-start p-2">טלפון</th>
            <th className="p-2">מקור</th><th className="p-2">ציון</th><th className="p-2">הסכמה</th><th className="p-2">סטטוס</th><th className="p-2">פעולות</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => {
            const wa = l.consent_marketing || l.source !== "outbound" ? waLink(l.phone, l.name) : null;
            return (
              <Fragment key={l.id}>
                <tr className="border-t border-line align-top">
                  <td className="p-2 whitespace-nowrap">{fmtDate(l.created_at)}</td>
                  <td className="p-2">
                    <button className="font-medium hover:underline text-start" onClick={() => setOpen(open === l.id ? null : l.id)}>
                      {l.name ?? "—"}
                    </button>
                    {l.business_name && <div className="text-muted">{l.business_name}</div>}
                  </td>
                  <td className="p-2" dir="ltr">{l.phone}</td>
                  <td className="p-2 text-center">{l.source}{l.utm_source ? ` · ${l.utm_source}` : ""}</td>
                  <td className="p-2 text-center">{l.score ?? "—"}</td>
                  <td className="p-2 text-center">{l.consent_marketing ? "✓" : "—"}</td>
                  <td className="p-2">
                    <select
                      className="input !py-1"
                      value={l.status}
                      disabled={busy === l.id}
                      onChange={(e) => patch(l.id, { status: e.target.value })}
                    >
                      {LEAD_STATUSES.map((s) => (<option key={s} value={s}>{STATUS_LABELS[s] ?? s}</option>))}
                    </select>
                  </td>
                  <td className="p-2 whitespace-nowrap">
                    {wa && l.status !== "do_not_contact" && (
                      <a className="btn btn-ghost !py-1 !px-2 text-xs" href={wa} target="_blank" rel="noopener">וואטסאפ</a>
                    )}{" "}
                    {l.status !== "paid" && (
                      <button className="btn btn-ghost !py-1 !px-2 text-xs" disabled={busy === l.id} onClick={() => markPaid(l.id)}>סמן כמשלם</button>
                    )}
                  </td>
                </tr>
                {open === l.id && (
                  <tr className="bg-paper">
                    <td colSpan={8} className="p-3 grid gap-2">
                      {l.needs && <p><b>צורך:</b> {l.needs}</p>}
                      {l.email && <p><b>מייל:</b> {l.email}</p>}
                      {l.vertical && <p><b>תחום:</b> {l.vertical}</p>}
                      {l.signup_clicked_at && <p><b>לחץ להרשמה:</b> {fmtDate(l.signup_clicked_at)}</p>}
                      <textarea
                        className="input"
                        rows={2}
                        defaultValue={l.notes ?? ""}
                        placeholder="הערות"
                        onBlur={(e) => e.target.value !== (l.notes ?? "") && patch(l.id, { notes: e.target.value })}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
