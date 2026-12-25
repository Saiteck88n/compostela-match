import Link from "next/link";
import type { ReactNode } from "react";
import { Cabecera } from "@/components/Cabecera";
import { RUTA_COOKIES } from "@/components/Cookies";
import { enlace, localeDe, traductor, type Idioma } from "@/i18n";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export type Seccion = { id?: string; titulo: string; contenido: ReactNode };

/**
 * Quién responde de los datos y cómo contactar. Lo decide el titular del
 * proyecto: mientras esté vacío, la página lo dice claramente en vez de
 * inventarlo.
 */
// De momento, solo el email de contacto (sin nombre), por decisión del titular.
export const RESPONSABLE: { nombre: string; contacto: string } | null = {
  nombre: "",
  contacto: "privacidad@yagora.app",
};

/** Texto del responsable, o aviso de que falta. */
export function textoResponsable(): string {
  return RESPONSABLE
    ? RESPONSABLE.nombre
      ? `${RESPONSABLE.nombre.replace(/\.$/, "")}. Contacto: ${RESPONSABLE.contacto}.`
      : `Contacto: ${RESPONSABLE.contacto}.`
    : "Pendiente de completar: la app está en pruebas privadas y estos datos se publicarán antes de abrirla al público.";
}

/** Lo mismo, para los textos legales en inglés. */
export function responsableEn(): string {
  if (!RESPONSABLE) return "To be completed: these details will be published before the app opens to the public.";
  const nombre = RESPONSABLE.nombre ? `${RESPONSABLE.nombre.replace(/\.$/, "")}. ` : "";
  return `${nombre}Contact: ${RESPONSABLE.contacto}.`;
}

const ACTUALIZACION = new Date(Date.UTC(2026, 11, 20));

/** «28 de noviembre de 2026», «28 November 2026»… */
function fechaActualizacion(idioma: Idioma, fecha: Date): string {
  return fecha.toLocaleDateString(localeDe(idioma), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Página de texto legal con el mismo estilo que las normas. */
export function PaginaLegal({
  idioma,
  ruta,
  titulo,
  entradilla,
  secciones,
  actualizacion = ACTUALIZACION,
  idiomaTexto = "es",
}: {
  idioma: Idioma;
  /** Esta página sin prefijo de idioma, para el selector. */
  ruta: string;
  titulo: string;
  entradilla: ReactNode;
  secciones: Seccion[];
  /** Si esta página cambió después que las demás. */
  actualizacion?: Date;
  /** Idioma en que está escrito el texto legal. */
  idiomaTexto?: Idioma;
}) {
  const t = traductor(idioma);
  const a = (r: string) => enlace(idioma, r);
  return (
    <main style={{ ...fontBody, background: C.bg, minHeight: "100vh" }}>
      <div className="max-w-xl mx-auto px-6 pt-10 pb-16">
        <Cabecera idioma={idioma} ruta={ruta} />
        <h1 style={{ ...fontDisplay, fontSize: 28, color: C.text, marginTop: 28 }}>{titulo}</h1>
        {idioma !== "es" && (
          <p
            className="rounded-xl p-3 mt-4"
            style={{ background: C.goldSoft, color: C.goldDark, fontSize: 14, lineHeight: 1.5, fontWeight: 600 }}
          >
            {idiomaTexto === "en" ? (
              <>
                This is a translation. If there is any difference, the{" "}
                <Link href={ruta} hrefLang="es" className="underline">Spanish version</Link> applies.
              </>
            ) : (
              <>
                {t("Este texto legal aún solo está disponible en español. Pronto lo tendrás en tu idioma.")}{" "}
                <Link href={enlace("en", ruta)} hrefLang="en" lang="en" className="underline">Read it in English</Link>
              </>
            )}
          </p>
        )}
        <div lang={idiomaTexto} style={{ fontSize: 14.5, color: C.textDim, marginTop: 8, lineHeight: 1.55 }}>{entradilla}</div>
        <div lang={idiomaTexto} className="mt-6 space-y-4">
          {secciones.map((s) => (
            <section
              key={s.titulo}
              id={s.id}
              className="rounded-2xl p-4"
              style={{ background: C.card, border: `1.5px solid ${C.line}` }}
            >
              <h2 style={{ ...fontDisplay, fontSize: 17, color: C.text }}>{s.titulo}</h2>
              <div className="legal" style={{ fontSize: 14, color: C.text, marginTop: 6, lineHeight: 1.6 }}>
                {s.contenido}
              </div>
            </section>
          ))}
        </div>
        <p style={{ fontSize: 12.5, color: C.textDim, marginTop: 24 }}>
          {t("Última actualización: {fecha}. Ver también:", { fecha: fechaActualizacion(idioma, actualizacion) })}{" "}
          <Link href={a("/normas")} style={{ color: C.sky }}>{t("normas")}</Link> ·{" "}
          <Link href={a("/privacidad")} style={{ color: C.sky }}>{t("privacidad")}</Link> ·{" "}
          <Link href={a(RUTA_COOKIES)} style={{ color: C.sky }}>{t("cookies")}</Link> ·{" "}
          <Link href={a("/terminos")} style={{ color: C.sky }}>{t("términos")}</Link>
        </p>
      </div>
    </main>
  );
}
