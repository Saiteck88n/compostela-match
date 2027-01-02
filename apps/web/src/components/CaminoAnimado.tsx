"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { alturaEn, dibujarCamino, kmEn, limitar, puntaGlobo, rango, type DatosCamino } from "@/lib/dibujo-camino";
import type { GloboPueblo } from "@/lib/portada";
import { fontDisplay } from "@/lib/tokens";
import css from "./CaminoAnimado.module.css";

/** Entre qué kilómetros se ve cada texto. */
const TRAMOS = [[-1, 5], [12, 75], [133, 230], [290, 455], [520, 655], [735, Infinity]];
/** El globo de un pueblo se ve entero a esta distancia (km) y se apaga a esta otra. */
const GLOBO_ENTERO = 6;
const GLOBO_FUERA = 12;

/**
 * El Camino Francés se recorre al bajar por la página. Sin librerías: un solo
 * bucle que dibuja cuando cambia la posición. No se toca el desplazamiento.
 */
export function CaminoAnimado({
  datos,
  lugares,
  globos,
  altura,
  descripcion,
  idioma,
  children,
}: {
  datos: DatosCamino;
  /** Qué se lee en la salida, en cada etapa y en la llegada. */
  lugares: string[];
  globos: GloboPueblo[];
  /** «{n} m de altura», ya traducido. */
  altura: string;
  descripcion: string;
  idioma: string;
  /** Un bloque por cada tramo de TRAMOS. */
  children: ReactNode[];
}) {
  const seccion = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const textos = useRef<HTMLDivElement>(null);
  const fotos = useRef<HTMLDivElement>(null);
  const km = useRef<HTMLSpanElement>(null);
  const lugar = useRef<HTMLSpanElement>(null);
  const metros = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const x = lienzo.current?.getContext("2d");
    if (!x || !seccion.current || !lienzo.current) return;
    const quieto = matchMedia("(prefers-reduced-motion: reduce)");
    const numero = new Intl.NumberFormat(idioma);
    const fin = datos.pueblos[datos.pueblos.length - 1];
    let W = 0;
    let H = 0;
    let ultimo = -1;
    let cuadro = 0;

    const escribir = (el: HTMLElement | null, texto: string) => {
      if (el && el.textContent !== texto) el.textContent = texto;
    };
    const pintar = (p: number) => {
      dibujarCamino(x, W, H, p, datos, quieto.matches);
      const k = kmEn(datos, p);
      Array.from(textos.current?.children ?? []).forEach((e, i) => {
        const [a, b] = TRAMOS[i];
        const margen = i ? 10 : 4;
        const sale = b > fin ? 1 : 1 - rango(k, b - margen, b);
        const ver = Math.min(i ? rango(k, a, a + margen) : 1, sale);
        const estilo = (e as HTMLElement).style;
        estilo.opacity = String(ver);
        estilo.visibility = ver > 0.01 ? "visible" : "hidden";
        estilo.transform = `translate3d(0, ${(1 - ver) * 14}px, 0)`;
      });
      Array.from(fotos.current?.children ?? []).forEach((e, i) => {
        const globo = e as HTMLElement;
        const { km: q, foto } = globos[i];
        const lejos = Math.abs(k - q);
        // La foto se pide un poco antes de llegar, no las doce de golpe.
        if (lejos < 60 && !globo.dataset.foto) {
          globo.dataset.foto = foto;
          (globo.firstElementChild as HTMLElement).style.backgroundImage = `url(${foto})`;
        }
        let ver = 1 - rango(lejos, GLOBO_ENTERO, GLOBO_FUERA);
        const { x: px, y: py } = puntaGlobo(W, H, p, datos, q);
        // Si el de la salida no cabe bajo el texto de la portada, espera a que se vaya y a que pase quien camina.
        if (q === 0 && ver > 0 && W < 600) {
          const texto = textos.current!;
          const bajo = texto.offsetTop + (texto.firstElementChild as HTMLElement).offsetHeight;
          if (py - globo.offsetHeight < bajo + 8) ver = rango(k, 7, 8.5) * (1 - rango(k, 10, 14));
        }
        globo.style.visibility = ver > 0.01 ? "visible" : "hidden";
        if (ver <= 0.01) return;
        globo.style.opacity = String(ver);
        globo.style.transform = `translate3d(${px}px, ${py}px, 0) translate(calc(-1 * var(--punta)), -100%) scale(${quieto.matches ? 1 : 0.7 + 0.3 * ver})`;
      });
      escribir(km.current, numero.format(Math.round(k)));
      escribir(metros.current, altura.replace("{n}", numero.format(Math.round(alturaEn(datos.alturas, k)))));
      const etapa = k <= 0 ? 0 : k >= fin ? lugares.length - 1 : datos.pueblos.findIndex((q) => q >= k);
      escribir(lugar.current, lugares[etapa]);
    };
    const mirar = () => {
      const r = seccion.current!.getBoundingClientRect();
      const fijo = lienzo.current!.parentElement!.clientHeight;
      if (r.bottom > 0) {
        const p = limitar(-r.top / Math.max(1, r.height - fijo));
        if (Math.abs(p - ultimo) > 0.00003) pintar((ultimo = p));
      }
      cuadro = requestAnimationFrame(mirar);
    };
    const medir = new ResizeObserver(() => {
      const el = lienzo.current!;
      const puntos = Math.min(2, devicePixelRatio || 1);
      W = el.clientWidth;
      H = el.clientHeight;
      el.width = W * puntos;
      el.height = H * puntos;
      x.setTransform(puntos, 0, 0, puntos, 0, 0);
      ultimo = -1;
    });
    medir.observe(lienzo.current);
    cuadro = requestAnimationFrame(mirar);
    return () => {
      cancelAnimationFrame(cuadro);
      medir.disconnect();
    };
  }, [datos, lugares, globos, altura, idioma]);

  return (
    <section ref={seccion} className={`camino-animado ${css.camino}`}>
      {/* Sin JavaScript no hay recorrido: que no quede un hueco enorme. */}
      <noscript>
        <style>{".camino-animado{height:auto!important}"}</style>
      </noscript>
      <div className={css.fijo}>
        <canvas ref={lienzo} className={css.lienzo} role="img" aria-label={descripcion} />
        <div ref={fotos} aria-hidden>
          {globos.map((g) => (
            <div key={g.pueblo} className={`${css.globo} ${g.km === datos.pueblos[datos.pueblos.length - 1] ? css.final : ""}`}>
              <span className={css.foto} />
              {g.pueblo}
            </div>
          ))}
        </div>
        <div ref={textos} className={`max-w-6xl mx-auto ${css.textos}`}>
          {children.map((c, i) => (
            <div key={i} className={css.paso}>
              {c}
            </div>
          ))}
        </div>
        <div className={css.pie} aria-hidden>
          <div className="max-w-6xl mx-auto px-6 flex items-end justify-between gap-4">
            <p className={css.km} style={fontDisplay}>
              <span ref={km}>0</span> <small>KM</small>
            </p>
            <p className={css.lugar}>
              <span ref={lugar}>{lugares[0]}</span>
              <br />
              <span ref={metros} />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
