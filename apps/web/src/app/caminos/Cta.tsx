import { URL_APP } from "@compostela/core";
import { traductor, type Idioma } from "@/i18n";
import { C, fontDisplay } from "@/lib/tokens";

/** Llamada a la app, común a las páginas de caminos. */
export function Cta({ idioma, titulo, texto }: { idioma: Idioma; titulo: string; texto: string }) {
  const t = traductor(idioma);
  return (
    <section className="rounded-3xl p-7 mt-10" style={{ background: C.sky }}>
      <h2 style={{ ...fontDisplay, color: C.card, fontSize: 24 }}>{titulo}</h2>
      <p style={{ color: C.skySoft, marginTop: 8, lineHeight: 1.55 }}>{texto}</p>
      <BotonApp idioma={idioma} />
      <p style={{ color: C.skySoft, fontSize: 13, marginTop: 10 }}>{t("Gratis, sin anuncios. Solo mayores de 18 años.")}</p>
    </section>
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
      style={{ background: C.sky }}
    >
      <p style={{ color: C.card, fontWeight: 700, lineHeight: 1.4, maxWidth: "40ch" }}>{texto}</p>
      <BotonApp idioma={idioma} className="" />
    </section>
  );
}
