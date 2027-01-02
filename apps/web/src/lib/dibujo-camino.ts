/**
 * El Camino dibujado de la portada: un perfil de alturas que se recorre al
 * bajar por la página. Solo dibuja; los datos y los textos llegan de fuera.
 */
export type DatosCamino = {
  /** [kilómetro, altura en metros], de la salida a la llegada. */
  alturas: [number, number][];
  /** Kilómetro de la salida y del final de cada etapa. */
  pueblos: number[];
  /** Habitantes de cada uno, en el mismo orden (0: no se dibuja). */
  habitantes: number[];
};

type Lienzo = CanvasRenderingContext2D;

/** Dónde espera cada persona (número de etapa en la que acaba) y su color. */
const GENTE: [number, string][] = [
  [7, "#1f4a73"],
  [12, "#a8482f"],
  [20, "#3f6b4f"],
  [28, "#5b4a7a"],
];
const TINTA = "#1c2f42";
const ORO = "#f0b92b";
const AZUL = "#1f4a73";
const TEJA = "#a8482f";
const CAL = "#fbf8f1";
/** Del amanecer a la puesta de sol. */
const CIELO: [number, number[]][] = [
  [0, [246, 226, 196]],
  [0.16, [214, 228, 236]],
  [0.55, [232, 234, 228]],
  [0.8, [247, 221, 176]],
  [1, [240, 190, 140]],
];

export const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const rango = (v: number, a: number, b: number) => limitar((v - a) / (b - a));

/** Altura en cualquier kilómetro, entre los dos puntos medidos más cercanos. */
export function alturaEn(alturas: [number, number][], km: number): number {
  const ultimo = alturas.length - 1;
  if (km <= alturas[0][0]) return alturas[0][1];
  if (km >= alturas[ultimo][0]) return alturas[ultimo][1];
  let a = 0;
  let b = ultimo;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (alturas[m][0] <= km) a = m;
    else b = m;
  }
  const tramo = alturas[b][0] - alturas[a][0] || 1;
  return alturas[a][1] + ((alturas[b][1] - alturas[a][1]) * (km - alturas[a][0])) / tramo;
}

function colorCielo(p: number): number[] {
  let i = 1;
  while (i < CIELO.length - 1 && CIELO[i][0] < p) i++;
  const [a, desde] = CIELO[i - 1];
  const [b, hasta] = CIELO[i];
  const t = rango(p, a, b);
  return desde.map((v, k) => Math.round(v + (hasta[k] - v) * t));
}

function persona(x: Lienzo, px: number, py: number, t: number, ropa: string, km: number, quieto: boolean) {
  const a = quieto ? 0.35 : Math.sin(km * 5) * 0.5;
  x.save();
  x.translate(px, py);
  x.scale(t, t);
  x.lineCap = "round";
  x.lineJoin = "round";
  const trazo = (color: string, ancho: number, ...lineas: [number, number, number, number][]) => {
    x.strokeStyle = color;
    x.lineWidth = ancho;
    x.beginPath();
    for (const [x1, y1, x2, y2] of lineas) {
      x.moveTo(x1, y1);
      x.lineTo(x2, y2);
    }
    x.stroke();
  };
  const paso = Math.sin(a) * 13;
  trazo(TINTA, 5, [0, -22, paso, 0], [0, -22, -paso, 0]);
  trazo(TINTA, 2.5, [15 + a * 5, -34, 19 - a * 5, 0]); // bastón
  x.fillStyle = TINTA; // mochila
  x.fillRect(-16, -47, 11, 22);
  trazo(ropa, 13, [0, -24, 1, -40]);
  trazo(ropa, 5, [2, -40, 15 + a * 5, -33]);
  x.fillStyle = "#e0ad84";
  x.beginPath();
  x.arc(3, -54, 7, 0, 7);
  x.fill();
  x.fillStyle = TINTA; // sombrero
  x.beginPath();
  x.ellipse(3, -58, 12, 2.6, 0, 0, 7);
  x.fill();
  x.beginPath();
  x.ellipse(3, -60, 6.5, 5, 0, Math.PI, 0);
  x.fill();
  x.restore();
}

function triangulo(x: Lienzo, x1: number, x2: number, base: number, alto: number) {
  x.beginPath();
  x.moveTo(x1, base);
  x.lineTo((x1 + x2) / 2, base - alto);
  x.lineTo(x2, base);
  x.fill();
}

/** Cada casa: dónde empieza, ancho, alto y tejado. La última es la iglesia. */
const ALDEA = [[-17, 20, 17, 10], [6, 12, 34, 13]];
const PUEBLO = [[-34, 18, 15, 10], [-15, 22, 21, 10], [20, 18, 16, 10], [7, 12, 40, 14]];
const VILLA = [[-54, 19, 18, 10], [38, 18, 20, 10], ...PUEBLO];
const CIUDAD = [[-75, 20, 23, 9], [57, 20, 24, 9], [-30, 13, 32, 9], [24, 13, 30, 9], ...VILLA];

/** Más gente, más casas y más grandes. La escala es logarítmica: si no, Pamplona sería 10.000 veces Foncebadón. */
export function tamanoPueblo(habitantes: number) {
  const casas = habitantes < 200 ? ALDEA : habitantes < 5000 ? PUEBLO : habitantes < 50000 ? VILLA : CIUDAD;
  return { casas, escala: 0.75 + 0.6 * rango(Math.log10(Math.max(1, habitantes)), 1, 5.3) };
}

/** `suelo` da la altura en pantalla del terreno: cada casa se apoya en el suyo. */
function pueblo(x: Lienzo, px: number, suelo: (px: number) => number, t: number, habitantes: number) {
  const { casas, escala } = tamanoPueblo(habitantes);
  const e = t * escala;
  const torre = casas.length - 1;
  casas.forEach(([izq, ancho, alto, tejado], i) => {
    x.save();
    x.translate(px, suelo(px + (izq + ancho / 2) * e) + 2);
    x.scale(e, e);
    x.fillStyle = CAL;
    x.fillRect(izq, -alto, ancho, alto + 12);
    x.fillStyle = TEJA;
    triangulo(x, izq - 2.5, izq + ancho + 2.5, -alto, tejado);
    if (i === torre) {
      x.fillStyle = TINTA;
      x.fillRect(izq + 4, -alto + 6, 4, 7);
    }
    x.restore();
  });
}

/** Una iglesia de dos torres, para la llegada. */
function catedral(x: Lienzo, px: number, py: number, t: number) {
  const PIEDRA = "#9c8059";
  const HUECO = "#4f3f2b";
  x.save();
  x.translate(px, py + 2);
  x.scale(t, t);
  x.fillStyle = "#8d7350";
  x.fillRect(-48, -58, 96, 58);
  for (const izq of [-52, 26]) {
    x.fillStyle = PIEDRA;
    for (const [d, y, w, h] of [[0, -104, 26, 104], [3, -124, 20, 22], [6, -138, 14, 16], [11.7, -158, 2.6, 16]]) x.fillRect(izq + d, y, w, h);
    x.beginPath();
    x.arc(izq + 13, -138, 7, Math.PI, 0);
    x.fill();
    x.fillStyle = HUECO;
    for (const [y, h] of [[-98, 17], [-70, 14], [-120, 12]]) x.fillRect(izq + 9, y, 8, h);
  }
  x.fillStyle = PIEDRA;
  x.fillRect(-16, -92, 32, 92);
  triangulo(x, -20, 20, -92, 24);
  x.fillStyle = HUECO;
  for (const [y, r, h] of [[-66, 9, 20], [-20, 8, 20]]) {
    x.beginPath();
    x.arc(0, y, r, Math.PI, 0);
    x.rect(-r, y, 2 * r, h);
    x.fill();
  }
  x.restore();
}

/** Kilómetro por el que se va según lo que se ha bajado (0 a 1). */
export function kmEn(datos: DatosCamino, p: number): number {
  return datos.pueblos[datos.pueblos.length - 1] * rango(p, 0.03, 0.95);
}

/** Las medidas del dibujo: dónde cae en pantalla cada kilómetro. */
function medidas(W: number, H: number, p: number, datos: DatosCamino) {
  const km = kmEn(datos, p);
  const movil = W < 600;
  const esc = movil ? 9 : 15;
  const base = H * 0.9;
  const alto = H * (movil ? 0.32 : 0.38);
  const ancla = W * (movil ? 0.5 : 0.56);
  const X = (k: number) => ancla + (k - km) * esc;
  const Y = (k: number) => base - alto * (alturaEn(datos.alturas, k) / 1500);
  return { km, movil, esc, base, alto, ancla, X, Y };
}

/** Dónde apunta el globo de un pueblo: por encima de quien camina y de las casas. */
export function puntaGlobo(W: number, H: number, p: number, datos: DatosCamino, k: number) {
  const { movil, X, Y } = medidas(W, H, p, datos);
  return { x: X(k), y: Y(k) - (movil ? 66 : 94) };
}

/** Dibuja un fotograma. `p` va de 0 (salida) a 1 (llegada). */
export function dibujarCamino(x: Lienzo, W: number, H: number, p: number, datos: DatosCamino, quieto: boolean) {
  const fin = datos.pueblos[datos.pueblos.length - 1];
  const { km, movil, esc, base, alto, ancla, X, Y } = medidas(W, H, p, datos);
  const t = movil ? 0.8 : 1.15;
  const alt = (k: number) => alturaEn(datos.alturas, k);
  const c = colorCielo(p);

  const fondo = x.createLinearGradient(0, 0, 0, H);
  fondo.addColorStop(0, "#f3f0e8");
  fondo.addColorStop(0.75, `rgb(${c})`);
  x.fillStyle = fondo;
  x.fillRect(0, 0, W, H);
  x.fillStyle = ORO;
  x.beginPath();
  // En el móvil va bajo, para no pisar los textos.
  const bajada = (p * 2 - 1) ** 2;
  x.arc(W * ((movil ? 0.86 : 0.93) - 0.07 * p), H * (movil ? 0.5 + 0.05 * bajada : 0.2 + 0.34 * bajada), Math.min(W, H) * 0.055, 0, 7);
  x.fill();

  // Montes del fondo: el mismo perfil, muy suavizado.
  const monte = (factor: number, radio: number, sube: number, relleno: string) => {
    x.beginPath();
    x.moveTo(0, H);
    for (let i = 0; i <= W + 12; i += 12) {
      const k = Math.abs(km * factor + ((i - W * 0.4) / esc) * (factor + 0.25)) % fin;
      let suma = 0;
      for (let j = -4; j <= 4; j++) suma += alt(k + (j * radio) / 4);
      x.lineTo(i, base - sube * H - alto * 0.5 * (suma / 9 / 1500));
    }
    x.lineTo(W, H);
    x.fillStyle = relleno;
    x.fill();
  };
  monte(0.15, 60, 0.17, `rgb(${c.map((v) => Math.round(v * 0.86))})`);
  monte(0.4, 26, 0.07, `rgb(${c.map((v, i) => Math.round(v * 0.5 + [52, 87, 112][i] * 0.5))})`);

  const suelo = (px: number) => Y(km + (px - ancla) / esc);
  datos.pueblos.slice(1, -1).forEach((k, i) => {
    if (X(k) > -130 && X(k) < W + 130) pueblo(x, X(k), suelo, t * 0.95, datos.habitantes[i + 1]);
  });
  if (X(fin) < W + 260) catedral(x, X(fin) + (movil ? 64 : 120), Y(fin), movil ? 0.95 : 1.6);

  const k0 = km - ancla / esc - 2;
  const k1 = km + (W - ancla) / esc + 2;
  x.beginPath();
  x.moveTo(0, H);
  for (let k = k0; k <= k1; k += 0.4) x.lineTo(X(k), Y(k));
  x.lineTo(W, H);
  x.fillStyle = AZUL;
  x.fill();

  // Lo que falta, a trazos; lo andado, pintado de amarillo.
  const linea = (a: number, b: number) => {
    x.beginPath();
    for (let k = a; k < b; k += 0.4) x.lineTo(X(k), Y(k) + 4);
    x.lineTo(X(b), Y(b) + 4);
    x.stroke();
  };
  x.lineCap = "round";
  x.lineJoin = "round";
  if (km < fin) {
    x.strokeStyle = "rgba(255,255,255,.56)";
    x.lineWidth = 3;
    x.setLineDash([3, 10]);
    linea(km, Math.min(fin, k1));
    x.setLineDash([]);
  }
  x.strokeStyle = ORO;
  x.lineWidth = movil ? 9 : 13;
  linea(Math.max(0, k0), Math.max(km, 0.01));

  // Cada persona espera en su pueblo y se pone detrás cuando la alcanzas.
  const separacion = (movil ? 30 : 46) / esc;
  GENTE.forEach(([etapa, ropa], i) => {
    const k = Math.max(datos.pueblos[etapa], km - separacion * (i + 1));
    if (X(k) > -40 && X(k) < W + 40) persona(x, X(k), Y(k) + 1, t, ropa, k, quieto);
  });
  persona(x, X(km), Y(km) + 1, t * 1.08, ORO, km, quieto);
}
