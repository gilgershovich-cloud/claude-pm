import { checkPassword, setAdminCookie } from "@/lib/admin-auth";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const form = await req.formData();
  const pw = String(form.get("password") ?? "");
  const base = new URL(req.url);
  if (!rateLimit(`login:${clientIp(req)}`, 10, 15 * 60 * 1000) || !checkPassword(pw)) {
    return Response.redirect(new URL("/login?e=1", base), 303);
  }
  await setAdminCookie();
  return Response.redirect(new URL("/admin", base), 303);
}
