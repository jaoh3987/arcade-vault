/**
 * Espejo de la política de contraseñas configurada en el dashboard de Supabase
 * (Authentication → Sign In / Providers → Email → Password Requirements).
 * Si esa política cambia, actualizar este regex es el único punto de edición.
 */
export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
/**
 * Valida una contraseña contra STRONG_PASSWORD_REGEX.
 * @returns el mensaje de error a mostrar, o `null` si la contraseña es válida.
 */
export function getPasswordError(password: string): string | null {
  if (!STRONG_PASSWORD_REGEX.test(password)) {
    return "Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo.";
  }
  return null;
}
