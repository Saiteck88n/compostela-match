import AsyncStorage from "@react-native-async-storage/async-storage";
import { esIdiomaApp, idiomaApp, idiomaDesdeLocales, setIdiomaApp, type IdiomaApp } from "@compostela/core";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";

/**
 * Idioma de la interfaz. Por defecto, el del móvil o navegador; el usuario
 * puede cambiarlo en su perfil y se recuerda en el dispositivo. Al cambiarlo
 * se vuelve a pintar toda la app (los textos se leen con tr()).
 */

const CLAVE = "compostela:idioma";

function idiomasDelDispositivo(): string[] {
  if (Platform.OS === "web" && typeof navigator !== "undefined") {
    return [...(navigator.languages ?? []), navigator.language].filter(Boolean);
  }
  try {
    return [Intl.DateTimeFormat().resolvedOptions().locale];
  } catch {
    return [];
  }
}

type Ctx = { idioma: IdiomaApp; cambiarIdioma: (i: IdiomaApp) => void; listo: boolean };
const Contexto = createContext<Ctx | null>(null);

export function IdiomaProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<IdiomaApp>(idiomaApp());
  const [listo, setListo] = useState(false);

  useEffect(() => {
    let vivo = true;
    AsyncStorage.getItem(CLAVE)
      .catch(() => null)
      .then((guardado) => {
        if (!vivo) return;
        const elegido = esIdiomaApp(guardado) ? guardado : idiomaDesdeLocales(idiomasDelDispositivo());
        setIdiomaApp(elegido);
        setIdioma(elegido);
        setListo(true);
      });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") document.documentElement.lang = idioma;
  }, [idioma]);

  const cambiarIdioma = useCallback((i: IdiomaApp) => {
    setIdiomaApp(i);
    setIdioma(i);
    AsyncStorage.setItem(CLAVE, i).catch(() => {});
  }, []);

  return <Contexto.Provider value={{ idioma, cambiarIdioma, listo }}>{children}</Contexto.Provider>;
}

export function useIdioma(): Ctx {
  const c = useContext(Contexto);
  if (!c) throw new Error("useIdioma fuera de IdiomaProvider");
  return c;
}
