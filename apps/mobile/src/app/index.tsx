import { Redirect } from "expo-router";
import { usePerfil } from "@/lib/perfil-store";

/** Punto de entrada: sin perfil, a la bienvenida; con perfil, a la app. */
export default function Inicio() {
  const { cargando, perfil } = usePerfil();
  if (cargando) return null;
  return <Redirect href={perfil ? "/perfil" : "/bienvenida"} />;
}
