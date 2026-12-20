import { notFound } from "next/navigation";
import { esIdiomaWeb, type Idioma } from "@/i18n";

/** El idioma de la URL ya validado (generateStaticParams solo crea los válidos). */
export function idiomaDe(v: string): Idioma {
  if (!esIdiomaWeb(v)) notFound();
  return v;
}
