import { clearAdminCookie } from "@/lib/admin-auth";

export async function POST(req: Request) {
  await clearAdminCookie();
  return Response.redirect(new URL("/login", req.url), 303);
}
