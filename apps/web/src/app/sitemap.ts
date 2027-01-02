import { WEB_PUBLICA } from "@compostela/core";
import type { MetadataRoute } from "next";
import { IDIOMAS, IDIOMAS_LEGALES, enlace, type Idioma } from "@/i18n";
import { rutasConEtapas, slugEtapa } from "@/lib/caminos";
import { MESES, idiomasIndexables } from "@/lib/meses";
import { RUTA_COMPANEROS } from "@/vistas/Companeros";
import { RUTA_QUE_ES } from "@/vistas/QueEs";
import { rutaMes } from "@/vistas/RutaMes";

// Se genera al compilar (también con la exportación estática de Cloudflare Pages).
export const dynamic = "force-static";

/** Cada página que se ofrece a los buscadores, una vez por idioma y con sus otras versiones (hreflang). */
export default function sitemap(): MetadataRoute.Sitemap {
  const todos = IDIOMAS.map((i) => i.k);
  const paginas: { r: string; idiomas: readonly Idioma[] }[] = [
    ...["/", RUTA_COMPANEROS, RUTA_QUE_ES, "/caminos", "/planificar", "/normas", "/proteccion-menores", "/borrar-cuenta"].map((r) => ({ r, idiomas: todos })),
    ...["/privacidad", "/terminos"].map((r) => ({ r, idiomas: IDIOMAS_LEGALES })),
  ];
  for (const { ruta, etapas } of rutasConEtapas()) {
    paginas.push({ r: `/caminos/${ruta.id}`, idiomas: todos });
    for (const e of etapas) paginas.push({ r: `/caminos/${ruta.id}/${slugEtapa(e)}`, idiomas: todos });
    const idiomas = idiomasIndexables(ruta.id);
    if (idiomas.length) for (const mes of MESES) paginas.push({ r: rutaMes(ruta.id, mes), idiomas });
  }
  const url = (r: string) => `${WEB_PUBLICA}${r === "/" ? "" : r}`;
  return paginas.flatMap(({ r, idiomas }) => {
    const languages = Object.fromEntries(idiomas.map((k) => [k, url(enlace(k, r))]));
    return idiomas.map((k) => ({ url: url(enlace(k, r)), alternates: { languages } }));
  });
}
