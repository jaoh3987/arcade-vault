import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
/** Refresca la sesión de Supabase en cada request (excepto assets estáticos). */
export function proxy(request: NextRequest) {
  return updateSession(request);
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
