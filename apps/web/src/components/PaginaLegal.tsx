import Link from "next/link";
import type { ReactNode } from "react";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export type Seccion = { titulo: string; contenido: ReactNode };

/**
 * Quién responde de los datos y cómo contactar. Lo decide el titular del
 * proyecto: mientras esté vacío, la página lo dice claramente en vez de
 * inventarlo.
 */
export const RESPONSABLE: { nombre: string; contacto: string } | null = null;

/** Texto del responsable, o aviso de que falta. */
export function textoResponsable(): string {
  return RESPONSABLE
    ? `${RESPONSABLE.nombre}. Contacto: ${RESPONSABLE.contacto}.`
    : "Pendiente de completar: la app está en pruebas privadas y estos datos se publicarán antes de abrirla al público.";
}

export const ACTUALIZACION = "28 de noviembre de 2026";

/** Página de texto legal con el mismo estilo que las normas. */
export function PaginaLegal({
  titulo,
  entradilla,
  secciones,
}: {
  titulo: string;
  entradilla: ReactNode;
  secciones: Seccion[];
}) {
  return (
    <main style={{ ...fontBody, background: C.bg, minHeight: "100vh" }}>
      <div className="max-w-xl mx-auto px-6 pt-10 pb-16">
        <p style={{ fontSize: 12, letterSpacing: 2, color: C.sky, fontWeight: 800 }}>COMPOSTELA MATCH</p>
        <h1 style={{ ...fontDisplay, fontSize: 28, color: C.text, marginTop: 4 }}>{titulo}</h1>
        <div style={{ fontSize: 14.5, color: C.textDim, marginTop: 8, lineHeight: 1.55 }}>{entradilla}</div>
        <div className="mt-6 space-y-4">
          {secciones.map((s) => (
            <section
              key={s.titulo}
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
          Última actualización: {ACTUALIZACION}. Ver también:{" "}
          <Link href="/normas" style={{ color: C.sky }}>normas</Link> ·{" "}
          <Link href="/privacidad" style={{ color: C.sky }}>privacidad</Link> ·{" "}
          <Link href="/terminos" style={{ color: C.sky }}>términos</Link>
        </p>
      </div>
    </main>
  );
}
