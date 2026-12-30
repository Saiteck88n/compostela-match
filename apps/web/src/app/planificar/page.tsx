import { Planificar, metadatosPlanificar } from "@/vistas/Planificar";

export const metadata = metadatosPlanificar("es");

export default function Pagina() {
  return <Planificar idioma="es" />;
}
