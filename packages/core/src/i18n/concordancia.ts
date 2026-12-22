/**
 * Casi todas las rutas son masculinas («el Camino Francés»), y así están
 * escritas las frases con {ruta}. La Vía de la Plata es femenina: sin esto
 * saldría «del Vía de la Plata». Se corrige aquí una vez, en lugar de duplicar
 * cada frase en todos los idiomas. Inglés, chino, coreano y japonés no lo
 * necesitan.
 */
const EN_FEMENINO: Record<string, readonly (readonly [string, string])[]> = {
  es: [
    ["del {ruta}", "de la {ruta}"],
    ["el {ruta}", "la {ruta}"],
    ["con quién hacerlo", "con quién hacerla"],
    ["en que lo encontrarás", "en que la encontrarás"],
  ],
  pt: [
    ["O meu {ruta}", "A minha {ruta}"],
    ["pelo {ruta}", "pela {ruta}"],
    ["do {ruta}", "da {ruta}"],
    ["o {ruta}", "a {ruta}"],
    ["com quem o fazer", "com quem a fazer"],
    ["em que o vais encontrar", "em que a vais encontrar"],
  ],
  fr: [
    ["Mon {ruta}", "Ma {ruta}"],
    ["du {ruta}", "de la {ruta}"],
    ["le {ruta}", "la {ruta}"],
    ["avec qui le faire", "avec qui la faire"],
    ["Il commence à", "Elle commence à"],
  ],
  it: [
    ["Il mio {ruta}", "La mia {ruta}"],
    ["del {ruta}", "della {ruta}"],
    ["il {ruta}", "la {ruta}"],
    ["con chi farlo", "con chi farla"],
    ["in cui lo incontrerai", "in cui la incontrerai"],
  ],
  de: [
    ["Mein {ruta}", "Meine {ruta}"],
    ["auf dem {ruta}", "auf der {ruta}"],
    ["des {ruta}", "der {ruta}"],
    ["den {ruta}", "die {ruta}"],
    ["Den {ruta}", "Die {ruta}"],
    ["Er beginnt in", "Sie beginnt in"],
  ],
};

/** Ajusta una frase, aún con sus {variables}, al género de la ruta. */
export function concordarRuta(idioma: string, frase: string, ruta: unknown): string {
  if (typeof ruta !== "string" || !/^V[ií]a /.test(ruta) || !frase.includes("{ruta}")) return frase;
  for (const [masculino, femenino] of EN_FEMENINO[idioma] ?? []) {
    // Solo palabras enteras: «el {ruta}» no debe tocar «del {ruta}». Sin
    // lookbehind ni \p{L}, que fallan en Safari antiguos.
    const patron = new RegExp(`(^|[\\s¿¡(«])${masculino.replace(/[{}]/g, "\\$&")}`, "g");
    frase = frase.replace(patron, (_, antes: string) => antes + femenino);
  }
  return frase;
}
