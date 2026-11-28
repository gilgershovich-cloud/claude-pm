import Link from "next/link";

export function AdminNav({ active }: { active: "overview" | "prospects" | "conversations" }) {
  const item = (key: typeof active, href: string, label: string) => (
    <Link
      href={href}
      className={`px-3 py-1.5 rounded-lg text-sm ${active === key ? "bg-brand text-white" : "text-muted hover:bg-brand-soft"}`}
    >
      {label}
    </Link>
  );
  return (
    <header className="bg-white border-b border-line">
      <div className="mx-auto max-w-7xl px-4 h-14 flex items-center gap-3">
        <span className="font-bold me-4">
          <span className="text-gradient">GrowthHunter</span> · RoboPostim
        </span>
        {item("overview", "/admin", "לידים ומדדים")}
        {item("prospects", "/admin/prospects", "מאתר לקוחות")}
        {item("conversations", "/admin/conversations", "שיחות")}
        <form method="post" action="/api/admin/logout" className="ms-auto">
          <button className="text-sm text-muted hover:underline">יציאה</button>
        </form>
      </div>
    </header>
  );
}

export function NotConfigured() {
  return (
    <div className="card p-5 text-warn">
      מסד הנתונים לא מוגדר. הגדירו DATABASE_URL (ראו ‎.env.example) כדי לשמור לידים ולהציג מדדים.
    </div>
  );
}

export { STATUS_LABELS, fmtDate } from "./labels";
