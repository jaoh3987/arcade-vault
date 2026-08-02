import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
/**
 * Route Handler de callback OAuth (Google/GitHub vía Supabase Auth).
 * Intercambia el `code` de la URL por una sesión y redirige a
 * `/completar-perfil` si el perfil todavía no tiene un `username`
 * confirmado (cuentas OAuth nuevas), o a `/biblioteca` en caso contrario.
 * Un `error` en la URL (login cancelado o rechazado por el proveedor)
 * redirige a `/login` mostrando el mensaje.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthErrorDescription = searchParams.get("error_description");
  if (oauthError) {
    const message = oauthErrorDescription ?? oauthError;
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(message)}`,
    );
  }
  if (!code) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("No se recibió un código de autorización.")}`,
    );
  }
  const supabase = await createClient();
  const { data, error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError || !data.user) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        exchangeError?.message ?? "No se pudo iniciar sesión.",
      )}`,
    );
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("username_confirmed")
    .eq("user_id", data.user.id)
    .single();
  if (profile && !profile.username_confirmed) {
    return NextResponse.redirect(`${origin}/completar-perfil`);
  }
  return NextResponse.redirect(`${origin}/biblioteca`);
}
