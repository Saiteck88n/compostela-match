import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Seccion } from "@/components/PaginaLegal";
import { SECCIONES, seccionCookies } from "./Privacidad";
import { SECCIONES_EN, seccionCookiesEn } from "./privacidad-en";
import { SECCIONES as TERMINOS } from "./Terminos";
import { SECCIONES_EN as TERMINOS_EN } from "./terminos-en";

/** Lo que tiene que coincidir entre idiomas: puntos, párrafos, plazos y artículos. */
function esqueleto(s: Seccion) {
  const html = renderToStaticMarkup(s.contenido);
  const texto = html.replace(/<[^>]+>/g, " ");
  return {
    id: s.id,
    puntos: html.split("<li").length,
    parrafos: html.split("<p").length,
    cifras: (texto.match(/\d+/g) ?? []).sort(),
    proveedores: ["Supabase", "Cloudflare", "Resend", "Expo", "OpenStreetMap", "Google", "Apple", "Mozilla", "Microsoft", "Booking"].filter((p) => texto.includes(p)),
  };
}

describe.each([
  ["privacidad", [...SECCIONES, seccionCookies(null)], [...SECCIONES_EN, seccionCookiesEn(null)]],
  ["términos", TERMINOS, TERMINOS_EN],
])("%s en inglés", (_, es, en) => {
  it("tiene las mismas secciones", () => {
    expect(en).toHaveLength(es.length);
  });

  es.forEach((s, i) => {
    it(`«${s.titulo}» dice lo mismo: puntos, cifras y proveedores`, () => {
      expect(esqueleto(en[i])).toEqual(esqueleto(s));
    });
  });
});
