import { Planificar, metadatosPlanificar } from "@/vistas/Planificar";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/planificar">) {
  return metadatosPlanificar(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/planificar">) {
  return <Planificar idioma={idiomaDe((await params).idioma)} />;
}
