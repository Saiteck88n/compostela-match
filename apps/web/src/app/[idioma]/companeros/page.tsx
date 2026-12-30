import { Companeros, metadatosCompaneros } from "@/vistas/Companeros";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/companeros">) {
  return metadatosCompaneros(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/companeros">) {
  return <Companeros idioma={idiomaDe((await params).idioma)} />;
}
