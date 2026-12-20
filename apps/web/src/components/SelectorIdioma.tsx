import { Globe } from "lucide-react";
import Link from "next/link";
import { IDIOMAS, enlace, traductor, type Idioma } from "@/i18n";

/**
 * Cambiar de idioma sin JavaScript: un desplegable <details> con un enlace a
 * esta misma página en cada idioma. `ruta` es la página sin prefijo («/caminos»).
 */
export function SelectorIdioma({
  idioma,
  ruta,
  color,
  fondo,
}: {
  idioma: Idioma;
  ruta: string;
  color: string;
  fondo: string;
}) {
  const t = traductor(idioma);
  const actual = IDIOMAS.find((i) => i.k === idioma)!;
  return (
    <details className="relative selector-idioma" style={{ color }}>
      <summary
        className="flex items-center gap-1.5 cursor-pointer select-none"
        style={{ fontSize: 15, fontWeight: 700, listStyle: "none" }}
        aria-label={t("Idioma: {idioma}. Cambiar idioma", { idioma: actual.nombre })}
      >
        <Globe size={17} aria-hidden /> {actual.nombre}
      </summary>
      <ul
        className="absolute right-0 z-10 mt-2 py-2 rounded-xl shadow-lg"
        style={{ background: fondo, minWidth: 160, border: `1px solid ${color}33` }}
      >
        {IDIOMAS.map((i) => (
          <li key={i.k}>
            <Link
              href={enlace(i.k, ruta)}
              hrefLang={i.k}
              lang={i.k}
              aria-current={i.k === idioma ? "page" : undefined}
              className="block px-4 py-1.5"
              style={{ color, fontWeight: i.k === idioma ? 800 : 500 }}
            >
              {i.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
