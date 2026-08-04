import { NextResponse, type NextRequest } from "next/server";
import {
  updateSession,
  getSessionUserFromRequest,
} from "@/lib/supabase/middleware";
/**
 * Refresca la sesión de Supabase en cada request (excepto assets estáticos)
 * y protege `/completar-perfil`, que asume una sesión activa tras OAuth.
 */
export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  if (request.nextUrl.pathname === "/completar-perfil") {
    const { data } = await getSessionUserFromRequest(request);
    if (!data.user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
