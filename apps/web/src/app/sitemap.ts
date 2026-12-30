import { WEB_PUBLICA } from "@compostela/core";
import type { MetadataRoute } from "next";
import { IDIOMAS, enlace } from "@/i18n";
import { rutasConEtapas, slugEtapa } from "@/lib/caminos";
import { MESES } from "@/lib/meses";

// Se genera al compilar (también con la exportación estática de Cloudflare Pages).
export const dynamic = "force-static";

/** Cada página una vez por idioma, con sus versiones en los demás (hreflang). */
export default function sitemap(): MetadataRoute.Sitemap {
  const rutas = ["/", "/caminos", "/planificar", "/normas", "/proteccion-menores", "/borrar-cuenta", "/privacidad", "/terminos"];
  for (const { ruta, etapas } of rutasConEtapas()) {
    rutas.push(`/caminos/${ruta.id}`);
    for (const e of etapas) rutas.push(`/caminos/${ruta.id}/${slugEtapa(e)}`);
    for (const mes of MESES) rutas.push(`/caminos/${ruta.id}/mes/${mes}`);
  }
  const url = (r: string) => `${WEB_PUBLICA}${r === "/" ? "" : r}`;
  return rutas.flatMap((r) => {
    const languages = Object.fromEntries(IDIOMAS.map((i) => [i.k, url(enlace(i.k, r))]));
    return IDIOMAS.map((i) => ({ url: url(enlace(i.k, r)), alternates: { languages } }));
  });
}
