import { ProteccionMenores, metadatosProteccionMenores } from "@/vistas/ProteccionMenores";

export const metadata = metadatosProteccionMenores("es");

export default function Pagina() {
  return <ProteccionMenores idioma="es" />;
}
