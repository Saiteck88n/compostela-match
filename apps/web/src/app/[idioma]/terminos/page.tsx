import { Terminos, metadatosTerminos } from "@/vistas/Terminos";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/terminos">) {
  return metadatosTerminos(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/terminos">) {
  return <Terminos idioma={idiomaDe((await params).idioma)} />;
}
