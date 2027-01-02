import { describe, expect, it } from "vitest";
import { STAGES } from "./data";
import { codigoDeInvitacion, enlaceInvitacion, enlacesLocalidad, trozosMensaje } from "./enlaces";

describe("enlacesLocalidad", () => {
  it("da albergues, hoteles, comer y mapa para una localidad", () => {
    const e = enlacesLocalidad("Roncesvalles");
    expect(e.map((x) => x.tipo)).toEqual(["albergues", "alojamiento", "comer", "mapa"]);
    expect(e[0].url).toBe(
      "https://www.google.com/maps/search/?api=1&query=albergue%20de%20peregrinos%20Roncesvalles",
    );
    expect(e[1].url).toContain("booking.com/searchresults.es.html?ss=Roncesvalles");
  });

  it("codifica acentos y espacios", () => {
    const url = enlacesLocalidad("Puente la Reina")[3].url;
    expect(url).toContain("query=Puente%20la%20Reina");
    expect(enlacesLocalidad("Portomarín")[3].url).toContain("Portomar%C3%ADn");
  });

  it("solo usa https y dominios conocidos", () => {
    for (const s of STAGES) {
      for (const e of enlacesLocalidad(s.to)) {
        const u = new URL(e.url);
        expect(u.protocol).toBe("https:");
        expect(["www.google.com", "www.booking.com"]).toContain(u.hostname);
      }
    }
  });

  it("sin localidad no hay enlaces", () => {
    expect(enlacesLocalidad("  ")).toEqual([]);
  });
});

describe("codigoDeInvitacion", () => {
  const c = "ab".repeat(32);
  it("lee el código del enlace web y del de la app", () => {
    expect(codigoDeInvitacion(enlaceInvitacion(c))).toBe(c);
    expect(codigoDeInvitacion(`yagora://invitacion#c=${c}`)).toBe(c);
    expect(codigoDeInvitacion(`compostelamatch://invitacion#c=${c}`)).toBe(c);
  });
  it("rechaza enlaces sin código o con un código mal formado", () => {
    expect(codigoDeInvitacion(null)).toBeNull();
    expect(codigoDeInvitacion("https://x/invitacion")).toBeNull();
    expect(codigoDeInvitacion("https://x/invitacion#c=123")).toBeNull();
    expect(codigoDeInvitacion(`https://x/invitacion#c=${c.toUpperCase()}`)).toBeNull();
  });
});

describe("trozosMensaje", () => {
  const enlaces = (x: string) => trozosMensaje(x).flatMap((p) => (p.enlace ? [p.enlace] : []));

  it("encuentra el enlace y no pierde texto", () => {
    const x = "Mira https://www.instagram.com/yagora_app?jplx=MW5== y me dices";
    expect(trozosMensaje(x).map((p) => p.texto).join("")).toBe(x);
    expect(enlaces(x)).toEqual([
      { url: "https://www.instagram.com/yagora_app?jplx=MW5==", dominio: "instagram.com", propio: false },
    ]);
    expect(trozosMensaje("Hola")).toEqual([{ texto: "Hola" }]);
    expect(trozosMensaje("")).toEqual([{ texto: "" }]);
  });

  it("admite varios enlaces y los que empiezan por www", () => {
    expect(enlaces("www.gronze.com, http://a.es").map((e) => e.url)).toEqual(["https://www.gronze.com", "http://a.es"]);
  });

  it("deja fuera la puntuación de la frase", () => {
    expect(enlaces("見てhttps://a.com/b。いいね")[0].url).toBe("https://a.com/b");
    expect(enlaces("(ver https://a.com/b).")[0].url).toBe("https://a.com/b");
    expect(enlaces("https://es.wikipedia.org/wiki/Sarria_(Lugo)")[0].url).toBe("https://es.wikipedia.org/wiki/Sarria_(Lugo)");
  });

  it("no enlaza lo que disfraza a dónde lleva ni otros protocolos", () => {
    for (const x of [
      "https://instagram.com@malo.com/x",
      "https://instagram.com\\@malo.com",
      "https://іnstagram.com",
      "http://192.168.1.1/a",
      "https://localhost/a",
      "https://a.com/\u202emoc.b",
      `https://${"a.".repeat(200)}com`,
      "javascript:alert(1)",
      "yagora://perfil",
      "awww.que bien",
    ]) expect(enlaces(x), x).toEqual([]);
  });

  it("enseña el dominio de verdad, no el que se parece", () => {
    expect(enlaces("https://yagora.app.malo.com/x")[0]).toMatchObject({ dominio: "yagora.app.malo.com", propio: false });
    expect(enlaces("https://yagora.app/invitacion#c=1")[0].propio).toBe(true);
    expect(enlaces("http://yagora.app")[0].propio).toBe(false);
    expect(enlaces("https://yagora.app:8443/")[0]).toMatchObject({ dominio: "yagora.app:8443", propio: false });
    expect(enlaces("https://www.com/")[0].dominio).toBe("www.com");
  });

  it("no se atasca con miles de paréntesis", () => {
    const x = `https://a.com/${")".repeat(20_000)}`;
    const antes = performance.now();
    expect(enlaces(x)[0].url).toBe("https://a.com/");
    expect(performance.now() - antes).toBeLessThan(200);
  });
});
