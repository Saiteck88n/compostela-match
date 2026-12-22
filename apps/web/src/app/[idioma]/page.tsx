import type { Metadata } from "next";
import { PortadaFlecha } from "@/components/PortadaFlecha";
import { alternativas, traductor } from "@/i18n";
import { idiomaDe } from "./idioma";

export async function generateMetadata({ params }: PageProps<"/[idioma]">): Promise<Metadata> {
  const idioma = idiomaDe((await params).idioma);
  const t = traductor(idioma);
  return {
    title: t("Yagora: encuentra con quién hacer el Camino de Santiago"),
    description: t(
      "Encuentra compañía compatible para hacer el Camino de Santiago: personas y grupos que caminan a tu ritmo.",
    ),
    alternates: alternativas(idioma, "/"),
  };
}

export default async function Portada({ params }: PageProps<"/[idioma]">) {
  return <PortadaFlecha idioma={idiomaDe((await params).idioma)} />;
}
