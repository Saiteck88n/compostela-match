import { rutasConEtapas } from "@/lib/caminos";
import { MESES } from "@/lib/meses";
import { PaginaRutaMes, metadatosRutaMes } from "@/vistas/RutaMes";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().flatMap(({ ruta }) => MESES.map((mes) => ({ ruta: ruta.id, mes })));
}

export async function generateMetadata({ params }: PageProps<"/caminos/[ruta]/mes/[mes]">) {
  const { ruta, mes } = await params;
  return metadatosRutaMes("es", ruta, mes);
}

export default async function Pagina({ params }: PageProps<"/caminos/[ruta]/mes/[mes]">) {
  const { ruta, mes } = await params;
  return <PaginaRutaMes idioma="es" rutaId={ruta} mes={mes} />;
}
