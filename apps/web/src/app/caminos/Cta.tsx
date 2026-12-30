import { URL_APP } from "@compostela/core";
import Link from "next/link";
import { RUTA_COOKIES } from "@/components/Cookies";
import { enlace, traductor, type Idioma } from "@/i18n";
import { C, fontDisplay } from "@/lib/tokens";

/** Llamada a la app y enlaces legales, comunes a las páginas de caminos. */
export function Cta({ idioma, titulo, texto }: { idioma: Idioma; titulo: string; texto: string }) {
  const t = traductor(idioma);
  return (
    <>
      <section className="rounded-3xl p-7 mt-10" style={{ background: C.goldSoft }}>
        <h2 style={{ ...fontDisplay, color: C.text, fontSize: 24 }}>{titulo}</h2>
        <p style={{ color: C.textDim, marginTop: 8, lineHeight: 1.55 }}>{texto}</p>
        <BotonApp idioma={idioma} />
        <p style={{ color: C.textDim, fontSize: 13, marginTop: 10 }}>{t("Gratis, sin anuncios. Solo mayores de 18 años.")}</p>
      </section>
      <nav className="flex flex-wrap gap-x-5 gap-y-2 mt-6" style={{ fontSize: 14 }} aria-label={t("Más páginas")}>
        <Link href={enlace(idioma, "/companeros")} style={{ color: C.sky }}>{t("Buscar compañeros")}</Link>
        <Link href={enlace(idioma, "/planificar")} style={{ color: C.sky }}>{t("Planificar")}</Link>
        <Link href={enlace(idioma, "/privacidad")} style={{ color: C.sky }}>{t("Privacidad")}</Link>
        <Link href={enlace(idioma, RUTA_COOKIES)} style={{ color: C.sky }}>{t("Cookies")}</Link>
      </nav>
    </>
  );
}

function BotonApp({ idioma, className = "mt-5" }: { idioma: Idioma; className?: string }) {
  const t = traductor(idioma);
  return (
    <a
      href={URL_APP}
      className={`inline-block rounded-full font-extrabold active:translate-y-px ${className}`}
      style={{ background: C.gold, color: C.onGold, padding: "12px 22px" }}
    >
      {t("Abrir la app")}
    </a>
  );
}

/** Versión corta, arriba de la página: para quien llega buscando compañía. */
export function CtaCorta({ idioma, texto }: { idioma: Idioma; texto: string }) {
  return (
    <section
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 mt-6"
      style={{ background: C.goldSoft }}
    >
      <p style={{ color: C.text, fontWeight: 700, lineHeight: 1.4, maxWidth: "40ch" }}>{texto}</p>
      <BotonApp idioma={idioma} className="" />
    </section>
  );
}
