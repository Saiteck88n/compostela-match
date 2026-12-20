import { Privacidad, metadatosPrivacidad } from "@/vistas/Privacidad";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/privacidad">) {
  return metadatosPrivacidad(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/privacidad">) {
  return <Privacidad idioma={idiomaDe((await params).idioma)} />;
}
