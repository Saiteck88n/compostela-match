import { tr } from "@compostela/core";
import { useState } from "react";
import { bloqueoDisponible, cambiarBloqueo, useBloqueo } from "@/lib/bloqueo";
import { avisar } from "@/lib/dialogos";
import { OpcionCard } from "./ui";

/** Opción de Perfil para pedir la huella al abrir la app (solo en la app instalada). */
export function AjusteBloqueo() {
  const { activo } = useBloqueo();
  const [ocupado, setOcupado] = useState(false);
  if (!bloqueoDisponible) return null;

  async function cambiar() {
    if (ocupado) return;
    setOcupado(true);
    try {
      if ((await cambiarBloqueo(!activo)) === "sin-proteccion") {
        avisar(
          tr("Tu móvil no tiene bloqueo de pantalla"),
          tr("Pon una huella, una cara o un PIN en los Ajustes del móvil y vuelve a intentarlo."),
        );
      }
    } catch {
      avisar(tr("No se ha podido guardar"), tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <OpcionCard
      titulo={tr("Bloquear la app con huella, cara o PIN")}
      descripcion={tr("Al abrir Yagora, o al volver después de un minuto, este móvil te pedirá la huella, la cara o el PIN.")}
      active={activo}
      onPress={() => void cambiar()}
    />
  );
}
