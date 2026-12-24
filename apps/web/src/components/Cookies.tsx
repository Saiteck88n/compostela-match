import { BannerCookies } from "@/components/BannerCookies";
import { enlace, traductor, type Idioma } from "@/i18n";

/** Dónde se explican las cookies, sin prefijo de idioma. */
export const RUTA_COOKIES = "/privacidad#cookies";

/** El banner de cookies en el idioma de la página. */
export function Cookies({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  return (
    <BannerCookies
      enlace={enlace(idioma, RUTA_COOKIES)}
      textos={{
        titulo: t("Cookies"),
        texto: t("Usamos una cookie necesaria para proteger la web. Las opcionales solo se usarían si las aceptas: hoy no hay ninguna."),
        aceptar: t("Aceptar"),
        rechazar: t("Rechazar"),
        mas: t("Más información"),
      }}
    />
  );
}
