import { WEB_PUBLICA } from "@compostela/core";
import { enlace, type Idioma } from "@/i18n";

/** Dónde está la página dentro de la web, para que Google lo enseñe en el resultado. */
export function Migas({ idioma, pasos }: { idioma: Idioma; pasos: { nombre: string; ruta: string }[] }) {
  const datos = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: pasos.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.nombre,
      item: `${WEB_PUBLICA}${enlace(idioma, p.ruta)}`,
    })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }} />;
}
