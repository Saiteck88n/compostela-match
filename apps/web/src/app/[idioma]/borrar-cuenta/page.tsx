import { BorrarCuenta, metadatosBorrarCuenta } from "@/vistas/BorrarCuenta";
import { idiomaDe } from "../idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]/borrar-cuenta">) {
  return metadatosBorrarCuenta(idiomaDe((await params).idioma));
}

export default async function Pagina({ params }: PageProps<"/[idioma]/borrar-cuenta">) {
  return <BorrarCuenta idioma={idiomaDe((await params).idioma)} />;
}
