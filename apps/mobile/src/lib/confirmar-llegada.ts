import { llegadaFinal, tr } from "@compostela/core";
import { confirmar } from "./dialogos";

/** La última etapa da el Camino por terminado: se pregunta antes, por si se ha pulsado sin querer. */
export function confirmarLlegada(rutaId: string, orden: number | null, marcar: () => void) {
  const lugar = llegadaFinal(rutaId, orden);
  if (!lugar) return marcar();
  confirmar({
    titulo: tr("¿Has llegado a {lugar}?", { lugar }),
    texto: tr("Es la última etapa: al marcarla, tu Camino queda como terminado."),
    boton: tr("Sí, he llegado"),
    tranquilo: true,
    alAceptar: marcar,
  });
}
