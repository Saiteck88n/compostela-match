import { notFound } from "next/navigation";
import { OTROS_IDIOMAS, esIdiomaWeb } from "@/i18n";

/**
 * La web en otros idiomas: /en, /fr/caminos… El español va en la raíz.
 * El <html> lo pone app/layout.tsx con lang="es": aquí se marca el idioma del
 * contenido y un script mínimo corrige el atributo de <html>.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return OTROS_IDIOMAS.map((idioma) => ({ idioma }));
}

export default async function LayoutIdioma({ children, params }: LayoutProps<"/[idioma]">) {
  const { idioma } = await params;
  if (!esIdiomaWeb(idioma)) notFound();
  return (
    <div lang={idioma} className="flex-1 flex flex-col">
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(idioma)}` }} />
      {children}
    </div>
  );
}
