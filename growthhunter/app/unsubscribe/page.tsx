import { UnsubscribeForm } from "./UnsubscribeForm";

export const metadata = { title: "הסרה מרשימת דיוור", robots: { index: false } };

export default function Unsubscribe() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-bold">הסרה מרשימת דיוור</h1>
      <p className="text-muted mt-2 mb-6">הזינו טלפון או מייל, ולא נפנה אליכם יותר.</p>
      <UnsubscribeForm />
    </main>
  );
}
