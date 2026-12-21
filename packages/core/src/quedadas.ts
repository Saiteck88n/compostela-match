import { localeApp, tr } from "./i18n";

/**
 * Utilidades para proponer quedadas: elegir día (de hoy a 7 días) y hora,
 * y mostrarlas. Las fechas se manejan en la hora local del dispositivo.
 */

export type DiaQuedada = { fecha: Date; etiqueta: string };

/** Los próximos `n` días (empezando hoy) con su etiqueta: «Hoy», «Mañana», «vie 5». */
export function diasParaQuedar(hoy: Date, n = 7): DiaQuedada[] {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Array.from({ length: n }, (_, i) => {
    const fecha = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const etiqueta =
      i === 0
        ? tr("Hoy")
        : i === 1
          ? tr("Mañana")
          : new Intl.DateTimeFormat(localeApp(), { weekday: "short", day: "numeric" }).format(fecha);
    return { fecha, etiqueta };
  });
}

/** «7», «7:30», «07:30» o «19.15» → [horas, minutos]; null si no es una hora válida. */
export function leerHora(texto: string): [number, number] | null {
  const m = texto.trim().match(/^(\d{1,2})(?:[:.h](\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  return [h, min];
}

/** Día + hora → fecha completa (local). null si la hora no es válida. */
export function cuandoQuedada(dia: Date, hora: string): Date | null {
  const h = leerHora(hora);
  if (!h) return null;
  return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h[0], h[1]);
}

/** «mar 3 dic · 07:00» en el idioma de la app. */
export function textoCuando(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = new Intl.DateTimeFormat(localeApp(), { weekday: "short", day: "numeric", month: "short" }).format(d);
  const hora = new Intl.DateTimeFormat(localeApp(), { hour: "2-digit", minute: "2-digit" }).format(d);
  return `${dia} · ${hora}`;
}

/** Margen tras la hora prevista antes de que la quedada desaparezca (igual que en la base de datos). */
const MARGEN_QUEDADA_MS = 60 * 60 * 1000;

/** ¿Se sigue mostrando? Hasta 1 hora después de la hora prevista. */
export function quedadaVigente(q: { cuando: string }, ahora: Date = new Date()): boolean {
  return new Date(q.cuando).getTime() > ahora.getTime() - MARGEN_QUEDADA_MS;
}
