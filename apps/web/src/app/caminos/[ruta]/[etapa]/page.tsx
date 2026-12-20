import { rutasConEtapas, slugEtapa } from "@/lib/caminos";
import { PaginaEtapa, metadatosEtapa } from "@/vistas/Etapa";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().flatMap(({ ruta, etapas }) => etapas.map((e) => ({ ruta: ruta.id, etapa: slugEtapa(e) })));
}

export async function generateMetadata({ params }: PageProps<"/caminos/[ruta]/[etapa]">) {
  const { ruta, etapa } = await params;
  return metadatosEtapa("es", ruta, etapa);
}

export default async function Pagina({ params }: PageProps<"/caminos/[ruta]/[etapa]">) {
  const { ruta, etapa } = await params;
  return <PaginaEtapa idioma="es" rutaId={ruta} s={etapa} />;
}
