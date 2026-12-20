import { rutasConEtapas } from "@/lib/caminos";
import { PaginaRuta, metadatosRuta } from "@/vistas/Ruta";
import { idiomaDe } from "../../idioma";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().map(({ ruta }) => ({ ruta: ruta.id }));
}

export async function generateMetadata({ params }: PageProps<"/[idioma]/caminos/[ruta]">) {
  const { idioma, ruta } = await params;
  return metadatosRuta(idiomaDe(idioma), ruta);
}

export default async function Pagina({ params }: PageProps<"/[idioma]/caminos/[ruta]">) {
  const { idioma, ruta } = await params;
  return <PaginaRuta idioma={idiomaDe(idioma)} rutaId={ruta} />;
}
