import type { Metadata } from "next";
import { PortadaFlecha } from "@/components/PortadaFlecha";
import { alternativas, traductor } from "@/i18n";
import { idiomaDe } from "./idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]">): Promise<Metadata> {
  const idioma = idiomaDe((await params).idioma);
  const t = traductor(idioma);
  return {
    title: t("Camino de Santiago: rutas, etapas y con quién caminar · Yagora"),
    description: t(
      "Planifica tu Camino de Santiago: rutas, etapas y kilómetros. Encuentra peregrinos y grupos que salen en tus fechas y van a tu ritmo.",
    ),
    alternates: alternativas(idioma, "/"),
  };
}

export default async function Portada({ params }: PageProps<"/[idioma]">) {
  return <PortadaFlecha idioma={idiomaDe((await params).idioma)} />;
}
