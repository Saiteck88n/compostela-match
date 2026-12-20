import { Terminos, metadatosTerminos } from "@/vistas/Terminos";

export const metadata = metadatosTerminos("es");

export default function Pagina() {
  return <Terminos idioma="es" />;
}
