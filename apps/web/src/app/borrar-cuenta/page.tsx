import { BorrarCuenta, metadatosBorrarCuenta } from "@/vistas/BorrarCuenta";

export const metadata = metadatosBorrarCuenta("es");

export default function Pagina() {
  return <BorrarCuenta idioma="es" />;
}
