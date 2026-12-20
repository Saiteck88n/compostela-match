import { Caminos, metadatosCaminos } from "@/vistas/Caminos";

export const metadata = metadatosCaminos("es");

export default function Pagina() {
  return <Caminos idioma="es" />;
}
