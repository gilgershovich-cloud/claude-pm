import Link from "next/link";
import { Clock, CalendarClock, Layers, ShieldCheck, Check } from "lucide-react";
import { PRODUCT, SITE } from "@/lib/client-config";
import { VERTICALS, type Vertical } from "@/lib/verticals";
import { Tracker } from "./Tracker";
import { Calculator } from "./Calculator";
import { PostGenerator } from "./PostGenerator";
import { LeadForm } from "./LeadForm";
import { ChatWidget } from "./ChatWidget";
import { ChatButton } from "./ChatButton";

const GENERIC = {
  headline: "תפסיקו לבזבז שעות על העתק-הדבק בקבוצות פייסבוק",
  sub: "רובו פוסטים מפרסמת עבורכם בקבוצות הרלוונטיות לפי לוח זמנים. אתם מתמקדים בלקוחות.",
  pains: [
    "שעה ויותר ביום של העתק-הדבק לקבוצות",
    "פוסטים שמתפרסמים באיחור או לא מתפרסמים בכלל",
    "עובד או סטודנט שמגויס רק בשביל להפיץ פוסטים",
  ],
  defaults: { postsPerDay: 30, minutesPerPost: 2, hourlyValue: 80 },
  examplePost: "",
};

export function LandingPage({ vertical }: { vertical?: Vertical }) {
  const c = vertical ?? GENERIC;
  const slug = vertical?.slug;

  return (
    <>
      <Tracker vertical={slug} />
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-line">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
          <Link href="/" className="font-bold text-lg">
            <span className="text-gradient">{PRODUCT.hebrewName}</span>
          </Link>
          <nav className="hidden sm:flex gap-5 text-sm text-muted">
            <a href="#calc">מחשבון חיסכון</a>
            <a href="#generator">מחולל פוסטים</a>
            <a href="#pricing">מחירים</a>
            <a href="#faq">שאלות</a>
          </nav>
          <a href="/go?from=header" className="btn btn-primary !py-2 text-sm">
            שבוע חינם
          </a>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-10 sm:pt-20 grid gap-10 md:grid-cols-[1.2fr_1fr] items-center">
          <div>
            {vertical && (
              <p className="inline-block text-sm font-medium text-brand bg-brand-soft rounded-full px-3 py-1 mb-4">
                ל{vertical.name}
              </p>
            )}
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight">{c.headline}</h1>
            <p className="mt-4 text-lg text-muted">{c.sub}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="/go?from=hero" className="btn btn-primary text-lg">
                להתחיל שבוע ניסיון חינם
              </a>
              <a href="#calc" className="btn btn-ghost text-lg">
                כמה זמן אחסוך?
              </a>
            </div>
            <p className="mt-3 text-sm text-muted">{PRODUCT.trial}</p>
          </div>
          <div className="card p-5 grid gap-3">
            <p className="font-semibold">מכירים את זה?</p>
            {c.pains.map((p) => (
              <p key={p} className="flex gap-2 text-muted">
                <span className="text-red-500">✕</span>
                {p}
              </p>
            ))}
            <hr className="border-line" />
            <p className="flex gap-2">
              <Check className="text-good shrink-0" size={20} />
              כותבים פעם אחת, בוחרים קבוצות ושעות, והמערכת מפרסמת.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 py-10 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Layers, t: "בוחרים קבוצות", d: "מסמנים את הקבוצות שבהן אתם כבר חברים ומפרסמים." },
            { icon: CalendarClock, t: "מתזמנים", d: "קובעים מתי ובאיזה קצב לפרסם. פרסום בקצב סביר שומר על החשבון." },
            { icon: Clock, t: "חוזרים לעבודה", d: "המערכת מפרסמת בשבילכם ואתם מטפלים בפניות." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="card p-5">
              <Icon className="text-brand" />
              <p className="font-semibold mt-3">{t}</p>
              <p className="text-muted mt-1">{d}</p>
            </div>
          ))}
        </section>

        {/* Calculator */}
        <section id="calc" className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl sm:text-3xl font-bold">כמה שעות הפרסום בקבוצות לוקח לכם?</h2>
          <p className="text-muted mt-2 mb-6">הזיזו את הסליידרים וקבלו אומדן חיסכון והמלצה על חבילה.</p>
          <Calculator vertical={slug} defaults={c.defaults} />
        </section>

        {/* Post generator */}
        <section id="generator" className="mx-auto max-w-3xl px-4 py-12">
          <h2 className="text-2xl sm:text-3xl font-bold">מחולל פוסטים לקבוצות, חינם</h2>
          <p className="text-muted mt-2 mb-6">
            כתבו מה אתם רוצים לפרסם וקבלו 5 גרסאות שונות. גרסאות שונות בכל קבוצה נראות טבעיות יותר.
          </p>
          <PostGenerator vertical={slug} example={c.examplePost} />
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-4xl px-4 py-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-center">מחירים פשוטים</h2>
          <p className="text-muted text-center mt-2 mb-8">{PRODUCT.trial}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {PRODUCT.plans.map((p) => (
              <div key={p.id} className={`card p-6 ${p.id === "pro" ? "ring-2 ring-brand" : ""}`}>
                <p className="text-xl font-bold">{p.name}</p>
                <p className="mt-2">
                  <span className="text-4xl font-bold">{p.monthly} ₪</span>
                  <span className="text-muted"> / חודש</span>
                </p>
                <p className="text-sm text-muted">או {p.yearlyMonthly} ₪ לחודש בתשלום שנתי</p>
                <ul className="mt-4 grid gap-2">
                  {p.highlights.map((h) => (
                    <li key={h} className="flex gap-2">
                      <Check className="text-good shrink-0" size={20} />
                      {h}
                    </li>
                  ))}
                </ul>
                <a href={`/go?from=pricing-${p.id}`} className="btn btn-primary w-full mt-6">
                  להתחיל שבוע חינם
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-4 py-12">
          <h2 className="text-2xl sm:text-3xl font-bold mb-6">שאלות נפוצות</h2>
          <div className="grid gap-3">
            {[
              ["צריך כרטיס אשראי לניסיון?", "לא. שבוע הניסיון חינם ובלי כרטיס אשראי."],
              ["זה מבטיח לי לידים?", "לא. המערכת חוסכת את העבודה הידנית של הפרסום. התוצאות תלויות בתוכן, בקבוצות ובהצעה שלכם."],
              ["זה בטוח לחשבון הפייסבוק שלי?", PRODUCT.caveats[1]],
              ["מה ההבדל בין החבילות?", "הבסיסית מתאימה לחשבון פייסבוק אחד ועד 100 פרסומים ביום. PRO מתאימה לעד 5 חשבונות, למשל לסוכנויות ולצוותים."],
            ].map(([qq, a]) => (
              <details key={qq} className="card p-4 group">
                <summary className="font-semibold cursor-pointer list-none flex justify-between">
                  {qq}
                  <span className="text-brand group-open:rotate-45 transition">+</span>
                </summary>
                <p className="text-muted mt-2">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="mx-auto max-w-2xl px-4 py-12">
          <LeadForm vertical={slug} title="רוצים שנציג יחזור אליכם?" />
          <div className="text-center mt-4">
            <ChatButton />
          </div>
        </section>

        {!vertical && (
          <section className="mx-auto max-w-6xl px-4 pb-14">
            <h2 className="text-xl font-bold mb-4">פתרונות לפי תחום</h2>
            <div className="flex flex-wrap gap-2">
              {VERTICALS.map((v) => (
                <Link key={v.slug} href={`/v/${v.slug}`} className="btn btn-ghost !py-1.5 text-sm">
                  {v.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted grid gap-2">
          <p className="flex items-center gap-2">
            <ShieldCheck size={16} /> האתר מופעל על ידי שותף שיווקי של {PRODUCT.hebrewName}. הרכישה וההרשמה מתבצעות באתר של {PRODUCT.name}.
          </p>
          <p className="flex gap-4">
            <Link href="/privacy" className="underline">פרטיות</Link>
            <Link href="/unsubscribe" className="underline">הסרה מרשימת דיוור</Link>
          </p>
        </div>
      </footer>

      <ChatWidget vertical={slug} ownerWhatsapp={SITE.ownerWhatsapp || undefined} />
    </>
  );
}
