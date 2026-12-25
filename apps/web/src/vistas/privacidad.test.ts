import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Seccion } from "@/components/PaginaLegal";
import { SECCIONES, seccionCookies } from "./Privacidad";
import { SECCIONES_EN, seccionCookiesEn } from "./privacidad-en";

/** Lo que tiene que coincidir entre idiomas: puntos, párrafos, plazos y artículos. */
function esqueleto(s: Seccion) {
  const html = renderToStaticMarkup(s.contenido);
  const texto = html.replace(/<[^>]+>/g, " ");
  return {
    id: s.id,
    puntos: html.split("<li").length,
    parrafos: html.split("<p").length,
    cifras: (texto.match(/\d+/g) ?? []).sort(),
    proveedores: ["Supabase", "Cloudflare", "Resend", "OpenStreetMap", "Google", "Apple", "Mozilla", "Microsoft"].filter((p) => texto.includes(p)),
  };
}

describe("privacidad en inglés", () => {
  const es = [...SECCIONES, seccionCookies(null)];
  const en = [...SECCIONES_EN, seccionCookiesEn(null)];

  it("tiene las mismas secciones", () => {
    expect(en).toHaveLength(es.length);
  });

  es.forEach((s, i) => {
    it(`«${s.titulo}» dice lo mismo: puntos, cifras y proveedores`, () => {
      expect(esqueleto(en[i])).toEqual(esqueleto(s));
    });
  });
});
