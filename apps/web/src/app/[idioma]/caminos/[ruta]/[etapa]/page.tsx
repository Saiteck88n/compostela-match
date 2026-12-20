import { rutasConEtapas, slugEtapa } from "@/lib/caminos";
import { PaginaEtapa, metadatosEtapa } from "@/vistas/Etapa";
import { idiomaDe } from "../../../idioma";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().flatMap(({ ruta, etapas }) => etapas.map((e) => ({ ruta: ruta.id, etapa: slugEtapa(e) })));
}

export async function generateMetadata({ params }: PageProps<"/[idioma]/caminos/[ruta]/[etapa]">) {
  const { idioma, ruta, etapa } = await params;
  return metadatosEtapa(idiomaDe(idioma), ruta, etapa);
}

export default async function Pagina({ params }: PageProps<"/[idioma]/caminos/[ruta]/[etapa]">) {
  const { idioma, ruta, etapa } = await params;
  return <PaginaEtapa idioma={idiomaDe(idioma)} rutaId={ruta} s={etapa} />;
}
