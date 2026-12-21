import { localeApp, tr } from "./i18n";

/**
 * Días en los chats: un rótulo («Hoy», «Ayer», «Miércoles, 16 de diciembre»)
 * encima del primer mensaje de cada día, en la hora local del dispositivo.
 */

/** Número de día de calendario local; con UTC no afectan los cambios de hora. */
const numeroDia = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

/** «Hoy», «Ayer» o la fecha con el día de la semana (y el año si no es el actual). */
export function etiquetaDia(iso: string, ahora: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hace = numeroDia(ahora) - numeroDia(d);
  if (hace === 0) return tr("Hoy");
  if (hace === 1) return tr("Ayer");
  const texto = new Intl.DateTimeFormat(localeApp(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(d.getFullYear() === ahora.getFullYear() ? {} : { year: "numeric" }),
  }).format(d);
  return texto.charAt(0).toLocaleUpperCase(localeApp()) + texto.slice(1);
}

/**
 * Rótulo que va encima del mensaje `i`, o null si no empieza un día.
 * La lista va del más nuevo al más antiguo, como la sirve la base de datos.
 */
export function rotuloDia(mensajes: readonly { creado_en: string }[], i: number, ahora: Date = new Date()): string | null {
  const actual = new Date(mensajes[i].creado_en);
  const anterior = mensajes[i + 1];
  if (anterior && numeroDia(new Date(anterior.creado_en)) === numeroDia(actual)) return null;
  return etiquetaDia(mensajes[i].creado_en, ahora) || null;
}
