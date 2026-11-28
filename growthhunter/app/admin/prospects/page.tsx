import { requireAdmin } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";
import { isAiConfigured } from "@/lib/ai";
import { listProspects, listFinderRuns } from "@/lib/admin-data";
import { VERTICALS } from "@/lib/verticals";
import { AdminNav, NotConfigured, fmtDate } from "@/components/admin/AdminNav";
import { FinderForm } from "@/components/admin/FinderForm";
import { ProspectCard } from "@/components/admin/ProspectCard";

export const dynamic = "force-dynamic";
export const metadata = { title: "GrowthHunter · מאתר לקוחות", robots: { index: false } };

const FILTERS = [
  ["new", "חדשים"],
  ["approved", "מאושרים"],
  ["contacted", "נשלחה פנייה"],
  ["replied", "השיבו"],
  ["converted", "הומרו"],
  ["rejected", "נדחו"],
  ["do_not_contact", "לא לפנות"],
] as const;

export default async function Prospects({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requireAdmin();
  const { s } = await searchParams;
  const status = FILTERS.some(([k]) => k === s) ? s : "new";
  if (!isDatabaseConfigured()) {
    return (<><AdminNav active="prospects" /><main className="mx-auto max-w-7xl px-4 py-8"><NotConfigured /></main></>);
  }
  const [prospects, runs] = await Promise.all([listProspects(status), listFinderRuns()]);

  return (
    <>
      <AdminNav active="prospects" />
      <main className="mx-auto max-w-7xl px-4 py-8 grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        <aside className="grid gap-4 lg:sticky lg:top-4">
          <FinderForm verticals={VERTICALS.map((v) => ({ slug: v.slug, name: v.name }))} aiReady={isAiConfigured()} />
          <div className="card p-4 text-sm">
            <p className="font-semibold mb-2">ריצות אחרונות</p>
            {runs.length === 0 && <p className="text-muted">עוד לא הורץ חיפוש.</p>}
            {runs.map((r) => (
              <p key={r.id} className="flex justify-between gap-2 border-t border-line py-1">
                <span className="truncate">{r.vertical ?? "כללי"} · {fmtDate(r.created_at)}</span>
                <span className={r.error ? "text-red-600" : ""}>{r.error ? "שגיאה" : `+${r.added}/${r.found}`}</span>
              </p>
            ))}
          </div>
          <div className="card p-4 text-xs text-muted leading-relaxed">
            <p className="font-semibold text-ink mb-1">כללי פנייה</p>
            פנייה אחת בלבד לכל עסק, ורק כדי לבקש רשות לשלוח פרטים. כל הודעה כוללת אפשרות הסרה. מי שביקש הסרה נחסם אוטומטית. מומלץ לבדוק את הנוסח מול עורך דין (סעיף 30א לחוק התקשורת).
          </div>
        </aside>

        <section className="grid gap-4">
          <nav className="flex flex-wrap gap-2">
            {FILTERS.map(([k, label]) => (
              <a key={k} href={`/admin/prospects?s=${k}`} className={`px-3 py-1.5 rounded-lg text-sm ${k === status ? "bg-brand text-white" : "bg-white border border-line"}`}>
                {label}
              </a>
            ))}
          </nav>
          {prospects.length === 0 && <p className="card p-5 text-muted">אין עסקים בסטטוס הזה. הריצו חיפוש מימין.</p>}
          {prospects.map((p) => (
            <ProspectCard key={p.id} p={JSON.parse(JSON.stringify(p))} />
          ))}
        </section>
      </main>
    </>
  );
}
