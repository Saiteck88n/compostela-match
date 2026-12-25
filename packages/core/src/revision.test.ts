import { describe, expect, it } from "vitest";
import { EMAIL_REVISION, entraConContrasena } from "./revision";

describe("cuenta de revisión de las tiendas", () => {
  it("solo esa dirección entra con contraseña", () => {
    expect(entraConContrasena(EMAIL_REVISION)).toBe(true);
    expect(entraConContrasena("  Revision@Yagora.app ")).toBe(true);
    expect(entraConContrasena("alguien@yagora.app")).toBe(false);
    expect(entraConContrasena("revision@yagora.app.otro.com")).toBe(false);
    expect(entraConContrasena("")).toBe(false);
  });
});
