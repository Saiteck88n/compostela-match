import { rutasConEtapas } from "@/lib/caminos";
import { PaginaRuta, metadatosRuta } from "@/vistas/Ruta";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().map(({ ruta }) => ({ ruta: ruta.id }));
}

export async function generateMetadata({ params }: PageProps<"/caminos/[ruta]">) {
  return metadatosRuta("es", (await params).ruta);
}

export default async function Pagina({ params }: PageProps<"/caminos/[ruta]">) {
  return <PaginaRuta idioma="es" rutaId={(await params).ruta} />;
}
