import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
/**
 * Refresca la sesión de Supabase en cada request siguiendo el patrón
 * estándar de @supabase/ssr. Debe llamarse desde `proxy.ts` en la raíz.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );
  // No eliminar: `getUser()` revalida el token con Supabase Auth en cada
  // request, refrescando la cookie de sesión antes de que expire.
  await supabase.auth.getUser();
  return response;
}
/**
 * Obtiene el usuario autenticado (revalidado contra Supabase Auth, no solo
 * leído de cookie) para proteger rutas puntuales en `proxy.ts`.
 */
export async function getSessionUserFromRequest(request: NextRequest) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll() {},
      },
    },
  );
  return supabase.auth.getUser();
}
