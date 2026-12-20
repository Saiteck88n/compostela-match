/**
 * Captcha de Cloudflare Turnstile para pedir el código de acceso.
 *
 * La clave del sitio es pública (va en la página igualmente). La secreta solo
 * está en Supabase. Si la clave queda vacía, no se pide captcha.
 * EXPO_PUBLIC_TURNSTILE_SITE_KEY la sustituye (las pruebas E2E usan la clave
 * de pruebas de Cloudflare, que siempre aprueba).
 */
const CLAVE_PUBLICA = "0x4AAAAAAG4ylTQBPljfHgDy";

export const CLAVE_CAPTCHA = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? CLAVE_PUBLICA;

/** El captcha se valida como si viniera de este dominio (la app nativa no tiene uno propio). */
export const ORIGEN_CAPTCHA = "https://yagora.app";

export type PropsCaptcha = {
  /** Token listo para enviar, o null si caducó o falló. */
  alResolver: (token: string | null) => void;
  idioma: string;
};
