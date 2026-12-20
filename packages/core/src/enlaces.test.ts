import { describe, expect, it } from "vitest";
import { STAGES } from "./data";
import { codigoDeInvitacion, enlaceInvitacion, enlacesLocalidad } from "./enlaces";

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
