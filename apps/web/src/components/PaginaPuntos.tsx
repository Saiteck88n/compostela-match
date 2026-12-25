import type { Metadata } from "next";
import Link from "next/link";
import { Cabecera } from "@/components/Cabecera";
import { alternativas, enlace, localeDe, traductor, type Idioma } from "@/i18n";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export type Punto = { titulo: string; texto: string };

/** Contacto para borrar cuentas y para protección de menores (lo piden las tiendas). */
export const EMAIL_CONTACTO = "privacidad@yagora.app";

export function metadatosPuntos(idioma: Idioma, ruta: string, titulo: string, description: string): Metadata {
  return { title: `${titulo} · Yagora`, description, alternates: alternativas(idioma, ruta) };
}

/**
 * Página informativa traducida entera, con un punto por tarjeta. A diferencia
 * de PaginaLegal (solo en español), la leen las tiendas de apps y gente de
 * fuera, así que todos sus textos pasan por t().
 */
export function PaginaPuntos({
  idioma,
  ruta,
  titulo,
  entradilla,
  puntos,
  email,
  actualizacion,
}: {
  idioma: Idioma;
  ruta: string;
  titulo: string;
  entradilla: string;
  puntos: Punto[];
  email: string;
  actualizacion: Date;
}) {
  const t = traductor(idioma);
  const a = (r: string) => enlace(idioma, r);
  const fecha = actualizacion.toLocaleDateString(localeDe(idioma), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <main style={{ ...fontBody, background: C.bg, minHeight: "100vh" }}>
      <div className="max-w-xl mx-auto px-6 pt-10 pb-16">
        <Cabecera idioma={idioma} ruta={ruta} />
        <h1 style={{ ...fontDisplay, fontSize: 28, color: C.text, marginTop: 28 }}>{titulo}</h1>
        <p style={{ fontSize: 14.5, color: C.textDim, marginTop: 8, lineHeight: 1.55 }}>{entradilla}</p>
        <div className="mt-6 space-y-4">
          {puntos.map((p) => (
            <section
              key={p.titulo}
              className="rounded-2xl p-4"
              style={{ background: C.card, border: `1.5px solid ${C.line}` }}
            >
              <h2 style={{ ...fontDisplay, fontSize: 17, color: C.text }}>{p.titulo}</h2>
              <p style={{ fontSize: 14, color: C.text, marginTop: 6, lineHeight: 1.6 }}>{p.texto}</p>
            </section>
          ))}
        </div>
        <p className="mt-6">
          <a href={`mailto:${email}`} style={{ color: C.sky, fontSize: 15, fontWeight: 700 }}>
            {email}
          </a>
        </p>
        <p style={{ fontSize: 12.5, color: C.textDim, marginTop: 24 }}>
          {t("Última actualización: {fecha}. Ver también:", { fecha })}{" "}
          <Link href={a("/normas")} style={{ color: C.sky }}>{t("normas")}</Link> ·{" "}
          <Link href={a("/privacidad")} style={{ color: C.sky }}>{t("privacidad")}</Link> ·{" "}
          <Link href={a("/terminos")} style={{ color: C.sky }}>{t("términos")}</Link>
        </p>
      </div>
    </main>
  );
}
