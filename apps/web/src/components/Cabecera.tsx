import Link from "next/link";
import { SelectorIdioma } from "@/components/SelectorIdioma";
import type { Idioma } from "@/i18n";
import { C } from "@/lib/tokens";

/** Enlace de vuelta y selector de idioma, arriba en las páginas interiores. */
export function Cabecera({
  idioma,
  ruta,
  volver,
}: {
  idioma: Idioma;
  /** Esta página sin prefijo de idioma, para el selector. */
  ruta: string;
  volver: { href: string; texto: string };
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Link href={volver.href} style={{ color: C.sky, fontWeight: 700 }}>
        ← {volver.texto}
      </Link>
      <SelectorIdioma idioma={idioma} ruta={ruta} color={C.text} fondo={C.card} />
    </div>
  );
}
