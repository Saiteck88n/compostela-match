import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/**
 * Traducir solos los mensajes en otro idioma. Encendido por defecto: se hace en
 * el dispositivo, sin enviar el texto a nadie. Se guarda en este dispositivo.
 */
const CLAVE = "compostela:traducir-solo";

export function useTraducirSolo(): [boolean, (v: boolean) => void] {
  /** Hasta saber lo guardado no se traduce nada. */
  const [activo, setActivo] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((v) => setActivo(v !== "0"))
      .catch(() => setActivo(true));
  }, []);
  function cambiar(v: boolean) {
    setActivo(v);
    AsyncStorage.setItem(CLAVE, v ? "1" : "0").catch(() => {});
  }
  return [activo === true, cambiar];
}
