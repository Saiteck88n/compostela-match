import { ProteccionMenores, metadatosProteccionMenores } from "@/vistas/ProteccionMenores";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/proteccion-menores">) {
  return metadatosProteccionMenores(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/proteccion-menores">) {
  return <ProteccionMenores idioma={idiomaDe((await params).idioma)} />;
}
