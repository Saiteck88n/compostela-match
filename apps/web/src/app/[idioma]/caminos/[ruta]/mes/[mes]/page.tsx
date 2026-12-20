import { rutasConEtapas } from "@/lib/caminos";
import { MESES } from "@/lib/meses";
import { PaginaRutaMes, metadatosRutaMes } from "@/vistas/RutaMes";
import { idiomaDe } from "../../../../idioma";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().flatMap(({ ruta }) => MESES.map((mes) => ({ ruta: ruta.id, mes })));
}

export async function generateMetadata({ params }: PageProps<"/[idioma]/caminos/[ruta]/mes/[mes]">) {
  const { idioma, ruta, mes } = await params;
  return metadatosRutaMes(idiomaDe(idioma), ruta, mes);
}

export default async function Pagina({ params }: PageProps<"/[idioma]/caminos/[ruta]/mes/[mes]">) {
  const { idioma, ruta, mes } = await params;
  return <PaginaRutaMes idioma={idiomaDe(idioma)} rutaId={ruta} mes={mes} />;
}
