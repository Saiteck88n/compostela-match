import { WEB_PUBLICA } from "@compostela/core";
import { traductor } from "@/i18n";
import { formatKm, rutasConEtapas, textosRuta } from "@/lib/caminos";
import { RUTA_COMPANEROS } from "@/vistas/Companeros";
import { RUTA_QUE_ES, puntosQueEs, queEs } from "@/vistas/QueEs";

export const dynamic = "force-static";

/** Resumen de la web en texto, para asistentes de IA (llmstxt.org). */
export function GET() {
  const t = traductor("es");
  const rutas = rutasConEtapas().map(({ ruta, etapas }) => {
    const { nombre, descripcion } = textosRuta("es", ruta);
    return `- [${nombre}](${WEB_PUBLICA}/caminos/${ruta.id}): ${formatKm(ruta.km)} km, ${etapas.length} etapas desde ${etapas[0].from}. ${descripcion}`;
  });
  const texto = [
    "# Yagora",
    `> ${queEs(t)}`,
    puntosQueEs(t).map((p) => `**${p.titulo}** ${p.texto}`).join("\n\n"),
    `## Páginas\n\n- [Qué es Yagora](${WEB_PUBLICA}${RUTA_QUE_ES})\n- [Cómo encontrar compañeros](${WEB_PUBLICA}${RUTA_COMPANEROS})\n- [Comparar rutas y planificar](${WEB_PUBLICA}/planificar)`,
    `## Rutas\n\n${rutas.join("\n")}`,
  ].join("\n\n");
  return new Response(`${texto}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
