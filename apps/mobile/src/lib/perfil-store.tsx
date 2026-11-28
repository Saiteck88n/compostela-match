import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PerfilUsuario } from "@compostela/core";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { CLAVE_PERFIL, parsearPerfil } from "./perfil-guardado";

type Estado =
  | { cargando: true; perfil: null }
  | { cargando: false; perfil: PerfilUsuario | null };

type PerfilContexto = Estado & {
  guardar: (p: PerfilUsuario) => Promise<boolean>;
  actualizar: (cambio: (p: PerfilUsuario) => PerfilUsuario) => void;
  borrar: () => Promise<void>;
};

const Ctx = createContext<PerfilContexto | null>(null);

export function PerfilProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ cargando: true, perfil: null });

  useEffect(() => {
    let vivo = true;
    AsyncStorage.getItem(CLAVE_PERFIL)
      .then((bruto) => vivo && setEstado({ cargando: false, perfil: parsearPerfil(bruto) }))
      .catch(() => vivo && setEstado({ cargando: false, perfil: null }));
    return () => {
      vivo = false;
    };
  }, []);

  const guardar = useCallback(async (p: PerfilUsuario) => {
    try {
      await AsyncStorage.setItem(CLAVE_PERFIL, JSON.stringify(p));
      setEstado({ cargando: false, perfil: p });
      return true;
    } catch {
      return false;
    }
  }, []);

  // Los cambios desde las pestañas se guardan solos, sin botón de "guardar".
  const actualizar = useCallback((cambio: (p: PerfilUsuario) => PerfilUsuario) => {
    setEstado((prev) => {
      if (prev.cargando || !prev.perfil) return prev;
      const nuevo = cambio(prev.perfil);
      AsyncStorage.setItem(CLAVE_PERFIL, JSON.stringify(nuevo)).catch(() => {});
      return { cargando: false, perfil: nuevo };
    });
  }, []);

  const borrar = useCallback(async () => {
    await AsyncStorage.removeItem(CLAVE_PERFIL).catch(() => {});
    setEstado({ cargando: false, perfil: null });
  }, []);

  const valor = useMemo(
    () => ({ ...estado, guardar, actualizar, borrar }),
    [estado, guardar, actualizar, borrar],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function usePerfil(): PerfilContexto {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePerfil necesita <PerfilProvider>");
  return ctx;
}

/** Para pantallas que solo se muestran con perfil ya creado. */
export function usePerfilSeguro() {
  const ctx = usePerfil();
  if (!ctx.perfil) throw new Error("Esta pantalla necesita un perfil creado");
  return { perfil: ctx.perfil, actualizar: ctx.actualizar, borrar: ctx.borrar };
}
