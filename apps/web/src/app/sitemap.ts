import { WEB_PUBLICA } from "@compostela/core";
import type { MetadataRoute } from "next";
import { rutasConEtapas, slugEtapa } from "@/lib/caminos";

export default function sitemap(): MetadataRoute.Sitemap {
  const paginas = ["", "/caminos", "/normas", "/privacidad", "/terminos"].map((p) => ({ url: `${WEB_PUBLICA}${p}` }));
  for (const { ruta, etapas } of rutasConEtapas()) {
    paginas.push({ url: `${WEB_PUBLICA}/caminos/${ruta.id}` });
    for (const e of etapas) paginas.push({ url: `${WEB_PUBLICA}/caminos/${ruta.id}/${slugEtapa(e)}` });
  }
  return paginas;
}
