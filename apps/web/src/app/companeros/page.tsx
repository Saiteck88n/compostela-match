import { Companeros, metadatosCompaneros } from "@/vistas/Companeros";

export const metadata = metadatosCompaneros("es");

export default function Pagina() {
  return <Companeros idioma="es" />;
}
