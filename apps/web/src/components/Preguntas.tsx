import { traductor, type Idioma } from "@/i18n";
import { fichaPreguntas, type Pregunta } from "@/lib/fichas";
import { C, fontDisplay } from "@/lib/tokens";
import { Ficha } from "./Ficha";

/** Preguntas con su respuesta a la vista, y las mismas en formato para buscadores e IA. */
export function Preguntas({ idioma, preguntas }: { idioma: Idioma; preguntas: Pregunta[] }) {
  const t = traductor(idioma);
  return (
    <section style={{ marginTop: 44 }}>
      <Ficha datos={fichaPreguntas(preguntas, idioma)} />
      <h2 style={{ ...fontDisplay, fontSize: 26 }}>{t("Preguntas frecuentes")}</h2>
      <div className="mt-4 grid gap-3">
        {preguntas.map((p) => (
          <div key={p.titulo} className="rounded-2xl p-5" style={{ background: C.card, border: `1px solid ${C.line}` }}>
            <h3 style={{ fontWeight: 700 }}>{p.titulo}</h3>
            <p style={{ lineHeight: 1.6, marginTop: 6 }}>{p.texto}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
