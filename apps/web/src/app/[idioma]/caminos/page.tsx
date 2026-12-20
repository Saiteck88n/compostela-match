import { Caminos, metadatosCaminos } from "@/vistas/Caminos";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/caminos">) {
  return metadatosCaminos(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/caminos">) {
  return <Caminos idioma={idiomaDe((await params).idioma)} />;
}
