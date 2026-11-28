import { PRODUCT } from "@/lib/client-config";

export const metadata = { title: "מדיניות פרטיות" };

// Template text. Have it reviewed by a lawyer before launch.
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-14 grid gap-4 leading-relaxed">
      <h1 className="text-2xl font-bold">מדיניות פרטיות</h1>
      <p>האתר מופעל על ידי שותף שיווקי של {PRODUCT.hebrewName}. כשאתם משאירים פרטים בטופס, במחשבון או בצ׳אט, אנחנו שומרים אותם כדי לחזור אליכם לגבי הפנייה.</p>
      <p>אם סימנתם הסכמה לקבלת הודעות שיווקיות, נוכל לשלוח לכם מידע על המוצר בטלפון, בוואטסאפ או במייל. אפשר להסיר את ההסכמה בכל עת בעמוד <a className="underline" href="/unsubscribe">הסרה מרשימת דיוור</a> או בתשובה ״הסר״.</p>
      <p>שיחות עם הנציג הדיגיטלי נשמרות לצורך מתן שירות ושיפורו, ומעובדות באמצעות ספק בינה מלאכותית. אל תשתפו בצ׳אט מידע רגיש.</p>
      <p>אנחנו משתמשים במזהה אנונימי בדפדפן כדי למדוד את יעילות הקמפיינים. איננו מוכרים את הפרטים שלכם.</p>
      <p>לשאלות ולבקשות לעיון או מחיקה של מידע, פנו אלינו דרך הטופס באתר.</p>
    </main>
  );
}
