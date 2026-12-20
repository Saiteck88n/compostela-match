import { Normas, metadatosNormas } from "@/vistas/Normas";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/normas">) {
  return metadatosNormas(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/normas">) {
  return <Normas idioma={idiomaDe((await params).idioma)} />;
}
