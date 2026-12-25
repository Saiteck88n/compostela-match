/**
 * Cuenta de prueba para quien revisa la app en Google Play. Las tiendas piden
 * un acceso que funcione siempre, sin esperar un código por correo, así que
 * esta única dirección entra con contraseña. La contraseña no está aquí: solo
 * en Supabase y en Play Console.
 */
export const EMAIL_REVISION = "revision@yagora.app";

/** ¿Es la cuenta que entra con contraseña en vez de con código? */
export function entraConContrasena(email: string): boolean {
  return email.trim().toLowerCase() === EMAIL_REVISION;
}
