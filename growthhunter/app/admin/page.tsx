import { requireAdmin } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";
import { getOverview, listLeads } from "@/lib/admin-data";
import { getVertical } from "@/lib/verticals";
import { AdminNav, NotConfigured } from "@/components/admin/AdminNav";
import { LeadsTable } from "@/components/admin/LeadsTable";

export const dynamic = "force-dynamic";
export const metadata = { title: "GrowthHunter · לוח בקרה", robots: { index: false } };

const ils = (n: number) => `${Math.round(n).toLocaleString("he-IL")} ₪`;
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 1000) / 10}%` : "—");

export default async function AdminHome() {
  await requireAdmin();
  if (!isDatabaseConfigured()) {
    return (
      <>
        <AdminNav active="overview" />
        <main className="mx-auto max-w-7xl px-4 py-8"><NotConfigured /></main>
      </>
    );
  }
  const [o, leads] = await Promise.all([getOverview(), listLeads()]);

  const funnel = [
    { label: "מבקרים", n: o.visitors30 },
    { label: "השתמשו במחשבון", n: o.calc30 },
    { label: "פתחו צ׳אט", n: o.chats30 },
    { label: "לידים", n: o.leads30 },
    { label: "לחיצות להרשמה", n: o.signupClicks30 },
  ];

  return (
    <>
      <AdminNav active="overview" />
      <main className="mx-auto max-w-7xl px-4 py-8 grid gap-6">
        <section className="grid gap-3 grid-cols-2 md:grid-cols-4">
          {[
            ["לידים (30 יום)", String(o.leads30), `${o.consented30} עם הסכמה לדיוור`],
            ["המרה מבקר → ליד", pct(o.leads30, o.visitors30), `${o.visitors30} מבקרים`],
            ["לקוחות משלמים", String(o.paidCustomers), `MRR שהבאנו: ${ils(o.mrr)}`],
            ["עמלות", ils(o.firstCommissionTotal), `+ ${ils(o.recurringCommissionMonthly)} בחודש חוזר`],
          ].map(([t, v, s]) => (
            <div key={t} className="card p-4">
              <p className="text-sm text-muted">{t}</p>
              <p className="text-3xl font-bold mt-1">{v}</p>
              <p className="text-xs text-muted mt-1">{s}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="card p-4 md:col-span-1">
            <p className="font-semibold mb-3">משפך (30 יום)</p>
            <div className="grid gap-2">
              {funnel.map((f) => (
                <div key={f.label}>
                  <div className="flex justify-between text-sm">
                    <span>{f.label}</span>
                    <span className="font-semibold">{f.n}</span>
                  </div>
                  <div className="h-2 rounded bg-brand-soft overflow-hidden">
                    <div
                      className="h-full bg-brand"
                      style={{ width: `${funnel[0].n ? Math.max(2, (f.n / funnel[0].n) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted mt-3">מחולל פוסטים: {o.generated30} שימושים</p>
          </div>
          <div className="card p-4">
            <p className="font-semibold mb-3">מקורות תנועה (30 יום)</p>
            <table className="w-full text-sm">
              <thead className="text-muted"><tr><th className="text-start">utm_source</th><th>מבקרים</th><th>לידים</th><th>המרה</th></tr></thead>
              <tbody>
                {o.byUtm.map((u) => (
                  <tr key={u.utm} className="border-t border-line">
                    <td className="py-1">{u.utm}</td><td className="text-center">{u.visitors}</td><td className="text-center">{u.leads}</td><td className="text-center">{pct(u.leads, u.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card p-4 grid gap-4 content-start">
            <div>
              <p className="font-semibold mb-2">לידים לפי ערוץ</p>
              {o.bySource.map((s) => (<p key={s.source} className="flex justify-between text-sm"><span>{s.source}</span><b>{s.n}</b></p>))}
            </div>
            <div>
              <p className="font-semibold mb-2">לידים לפי תחום</p>
              {o.byVertical.map((s) => (<p key={s.vertical} className="flex justify-between text-sm"><span>{getVertical(s.vertical)?.name ?? s.vertical}</span><b>{s.n}</b></p>))}
            </div>
          </div>
        </section>

        <section>
          <p className="font-semibold mb-3">לידים</p>
          <LeadsTable leads={JSON.parse(JSON.stringify(leads))} />
        </section>
      </main>
    </>
  );
}
