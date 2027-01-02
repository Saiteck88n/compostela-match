import { QueEs, metadatosQueEs } from "@/vistas/QueEs";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/que-es-yagora">) {
  return metadatosQueEs(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/que-es-yagora">) {
  return <QueEs idioma={idiomaDe((await params).idioma)} />;
}
