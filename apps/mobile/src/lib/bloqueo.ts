import { pideDesbloqueo, tr } from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Autenticacion from "expo-local-authentication";
import { useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";

/**
 * Bloqueo de la app con la huella, la cara o el PIN del móvil. Es opcional, se
 * activa en cada móvil y solo existe en la app instalada (no en la web).
 *
 * La huella la comprueba el sistema: la app solo recibe un sí o un no. No
 * sustituye al código de acceso ni cambia la sesión; protege de quien coja el
 * móvil ya desbloqueado.
 */
const CLAVE = "yagora:bloqueo";

export const bloqueoDisponible = Platform.OS !== "web";

/**
 * - «cargando»: aún no se sabe si este móvil tiene el bloqueo puesto.
 * - «abierta»: se usa con normalidad.
 * - «tapada»: está en segundo plano; se tapa para que al volver no se use nada
 *   antes de decidir si hay que pedir la huella. Límite conocido: el sistema
 *   puede enseñar la última pantalla en la lista de apps recientes.
 * - «cerrada»: hay que identificarse.
 */
export type Fase = "cargando" | "abierta" | "tapada" | "cerrada";

type Estado = {
  activo: boolean;
  fase: Fase;
  /** La app aún no se ha enseñado desde que arrancó: no se pinta ni debajo del bloqueo. */
  sinEstrenar: boolean;
};

let estado: Estado = bloqueoDisponible
  ? { activo: false, fase: "cargando", sinEstrenar: true }
  : { activo: false, fase: "abierta", sinEstrenar: false };
let salioEn = 0;
const oyentes = new Set<() => void>();

function poner(cambio: Partial<Estado>) {
  estado = { ...estado, ...cambio };
  oyentes.forEach((o) => o());
}

if (bloqueoDisponible) {
  // Si no se puede leer (ni al segundo intento), mejor pedir la huella de más que de menos.
  AsyncStorage.getItem(CLAVE)
    .catch(() => AsyncStorage.getItem(CLAVE))
    .catch(() => "1")
    .then((v) => (v === "1" ? poner({ activo: true, fase: "cerrada" }) : abrir()));

  AppState.addEventListener("change", (s) => {
    if (!estado.activo) return;
    if (s === "background" && estado.fase === "abierta") {
      salioEn = Date.now();
      poner({ fase: "tapada" });
    } else if (s === "active" && estado.fase === "tapada") {
      poner({ fase: pideDesbloqueo(salioEn, Date.now()) ? "cerrada" : "abierta" });
    }
  });
}

function suscribir(o: () => void) {
  oyentes.add(o);
  return () => {
    oyentes.delete(o);
  };
}
const leer = () => estado;

/** true si este móvil tiene el bloqueo puesto, o si aún no se sabe. */
export const conBloqueo = () => estado.activo || estado.fase === "cargando";

export const alCambiarBloqueo = suscribir;

export function useBloqueo(): Estado {
  return useSyncExternalStore(suscribir, leer, leer);
}

/** Enseña la app: tras identificarse, o si este móvil no tiene el bloqueo puesto. */
export function abrir() {
  poner({ fase: faseAlAbrir(), sinEstrenar: false });
}

/** Si la respuesta llega con la app ya en segundo plano, queda tapada y el minuto cuenta desde ahora. */
function faseAlAbrir(): Fase {
  if (!estado.activo || AppState.currentState !== "background") return "abierta";
  salioEn = Date.now();
  return "tapada";
}

/** false mientras la app está tapada o bloqueada: un diálogo que quedara abierto no debe hacer nada. */
export function sePuedeUsar(): boolean {
  return estado.fase === "abierta";
}

export type Identificacion = "si" | "no" | "sin-proteccion";

/** Pide la huella, la cara o el PIN. «sin-proteccion»: el móvil no tiene bloqueo de pantalla. */
export async function identificar(): Promise<Identificacion> {
  try {
    if ((await Autenticacion.getEnrolledLevelAsync()) === Autenticacion.SecurityLevel.NONE) return "sin-proteccion";
    const r = await Autenticacion.authenticateAsync({ promptMessage: tr("Desbloquea Yagora") });
    return r.success ? "si" : "no";
  } catch {
    return "no";
  }
}

/** Activa o quita el bloqueo. En los dos casos hay que identificarse antes. */
export async function cambiarBloqueo(v: boolean): Promise<Identificacion> {
  const r = await identificar();
  if (r !== "si") return r;
  if (v) await AsyncStorage.setItem(CLAVE, "1");
  else await AsyncStorage.removeItem(CLAVE);
  poner({ activo: v });
  abrir();
  return r;
}

/** Al cerrar sesión o borrar la cuenta: el bloqueo era de esa persona. */
export async function olvidarBloqueo(): Promise<void> {
  if (!bloqueoDisponible) return;
  await AsyncStorage.removeItem(CLAVE).catch(() => {});
  poner({ activo: false, fase: "abierta", sinEstrenar: false });
}
