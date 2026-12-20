import { URL_APP } from "@compostela/core";
import { ArrowRight } from "lucide-react";
import { traductor, type Idioma } from "@/i18n";
import { C, fontDisplay } from "@/lib/tokens";

/** Llamada a la app, común a las páginas de caminos. */
export function Cta({ idioma, titulo, texto }: { idioma: Idioma; titulo: string; texto: string }) {
  const t = traductor(idioma);
  return (
    <section className="rounded-3xl p-7 mt-10" style={{ background: C.sky }}>
      <h2 style={{ ...fontDisplay, color: "#fff", fontSize: 24 }}>{titulo}</h2>
      <p style={{ color: C.skySoft, marginTop: 8, lineHeight: 1.55 }}>{texto}</p>
      <a
        href={URL_APP}
        className="inline-flex items-center gap-2 rounded-full font-extrabold mt-5"
        style={{ background: C.gold, color: C.onGold, padding: "12px 22px" }}
      >
        {t("Abrir la app")} <ArrowRight size={18} aria-hidden />
      </a>
      <p style={{ color: C.skySoft, fontSize: 13, marginTop: 10 }}>{t("Gratis, sin anuncios. Solo mayores de 18 años.")}</p>
    </section>
  );
}
