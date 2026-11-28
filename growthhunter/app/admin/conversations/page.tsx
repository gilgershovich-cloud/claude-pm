import { requireAdmin } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";
import { listConversations, readableTranscript } from "@/lib/admin-data";
import { AdminNav, NotConfigured, fmtDate } from "@/components/admin/AdminNav";

export const dynamic = "force-dynamic";
export const metadata = { title: "GrowthHunter · שיחות", robots: { index: false } };

export default async function Conversations() {
  await requireAdmin();
  if (!isDatabaseConfigured()) {
    return (<><AdminNav active="conversations" /><main className="mx-auto max-w-5xl px-4 py-8"><NotConfigured /></main></>);
  }
  const convs = await listConversations();
  return (
    <>
      <AdminNav active="conversations" />
      <main className="mx-auto max-w-5xl px-4 py-8 grid gap-3">
        {convs.length === 0 && <p className="card p-5 text-muted">עוד אין שיחות.</p>}
        {convs.map((c) => (
          <details key={c.id} className="card p-4">
            <summary className="cursor-pointer flex flex-wrap gap-3 justify-between">
              <span className="font-medium">{c.lead_name ? `ליד: ${c.lead_name}` : "אנונימי"} · {c.turns} הודעות</span>
              <span className="text-sm text-muted">{c.vertical ?? "כללי"} · {fmtDate(c.updated_at)}</span>
            </summary>
            <div className="grid gap-2 mt-3">
              {readableTranscript(c.transcript).map((m, i) => (
                <p key={i} className={`rounded-xl px-3 py-2 text-sm whitespace-pre-line ${m.role === "user" ? "bg-brand-soft" : m.role === "tool" ? "text-xs text-muted" : "bg-paper"}`}>
                  <b>{m.role === "user" ? "גולש" : m.role === "tool" ? "" : "נציג"}</b> {m.text}
                </p>
              ))}
            </div>
          </details>
        ))}
      </main>
    </>
  );
}
