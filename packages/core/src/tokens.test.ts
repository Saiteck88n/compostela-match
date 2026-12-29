import { describe, expect, it } from "vitest";
import { LOGO, PALETAS, temaDesde } from "./tokens";

describe("temas", () => {
  it("por defecto es «pincelada»; «clasico» solo si se pide", () => {
    expect(temaDesde(undefined)).toBe("pincelada");
    expect(temaDesde("")).toBe("pincelada");
    expect(temaDesde("otro")).toBe("pincelada");
    expect(temaDesde("clasico")).toBe("clasico");
  });
  it("los temas tienen las mismas claves y colores válidos", () => {
    const claves = Object.keys(PALETAS.clasico).sort();
    for (const p of Object.values(PALETAS)) expect(Object.keys(p).sort()).toEqual(claves);
    for (const p of Object.values(PALETAS)) for (const v of Object.values(p)) expect(v).toMatch(/^#[0-9A-F]{6}$/i);
  });
  it("el clásico conserva el azul y amarillo de las señales", () => {
    expect(PALETAS.clasico.sky).toBe("#003399");
    expect(PALETAS.clasico.gold).toBe("#FFCC00");
  });
  it("los textos se leen en todos los temas (contraste AA, 4,5:1)", () => {
    const luz = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contraste = (a: string, b: string) => {
      const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    for (const [tema, p] of Object.entries(PALETAS)) {
      const parejas: [string, string, string][] = [
        ["text/bg", p.text, p.bg],
        ["text/card", p.text, p.card],
        ["textDim/bg", p.textDim, p.bg],
        ["textDim/cardSoft", p.textDim, p.cardSoft],
        ["onGold/gold", p.onGold, p.gold],
        ["goldDark/goldSoft", p.goldDark, p.goldSoft],
        ["goldDark/card", p.goldDark, p.card],
        ["sky/bg", p.sky, p.bg],
        ["skyDark/skySoft", p.skyDark, p.skySoft],
        ["enMarca/marca", p.enMarca, p.marca],
        ["sobreMarca/marca", p.sobreMarca, p.marca],
        ["coral/card", p.coral, p.card],
        ["blanco/coralFuerte", p.blanco, p.coralFuerte],
        ["blanco/goldFuerte", p.blanco, p.goldFuerte],
      ];
      for (const [nombre, a, b] of parejas) expect(contraste(a, b), `${tema}: ${nombre}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contraste(LOGO.flecha, LOGO.fondo)).toBeGreaterThanOrEqual(4.5);
  });
});
