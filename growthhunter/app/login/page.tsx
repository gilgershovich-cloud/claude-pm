export const metadata = { title: "כניסה ללוח הבקרה", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  const configured = Boolean(process.env.ADMIN_PASSWORD);
  return (
    <main className="mx-auto max-w-sm px-4 py-20">
      <h1 className="text-2xl font-bold mb-6">GrowthHunter · כניסה</h1>
      {!configured ? (
        <p className="card p-4 text-warn">יש להגדיר ADMIN_PASSWORD במשתני הסביבה.</p>
      ) : (
        <form method="post" action="/api/admin/login" className="card p-5 grid gap-3">
          <input type="password" name="password" required className="input" placeholder="סיסמה" autoFocus />
          {e && <p className="text-sm text-red-600">סיסמה שגויה</p>}
          <button className="btn btn-primary">כניסה</button>
        </form>
      )}
    </main>
  );
}
