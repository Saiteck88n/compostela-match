import type { Metadata } from "next";
import { PortadaFlecha } from "@/components/PortadaFlecha";
import { alternativas } from "@/i18n";

export const metadata: Metadata = {
  title: "Camino de Santiago: rutas, etapas y con quién caminar · Yagora",
  description:
    "Planifica tu Camino de Santiago: rutas, etapas y kilómetros. Encuentra peregrinos y grupos que salen en tus fechas y van a tu ritmo.",
  alternates: alternativas("es", "/"),
};

/**
 * Portada pública en español; los demás idiomas están en app/[idioma].
 * La portada del tema «clasico» se retiró (20/12/2026): sigue en la etiqueta
 * de git `estilo-clasico`.
 */
export default function Portada() {
  return <PortadaFlecha idioma="es" />;
}
