import { olvidarEsteDispositivo } from "./avisos-push";
import { olvidarEleccionAvisos } from "./ofrecer-avisos";
import { tr } from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import { PERFIL_VACIO, type NuevoViaje, type PerfilUsuario } from "@compostela/core";
import type { Session } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CLAVE_PERFIL, parsearPerfil } from "./perfil-guardado";
import {
  ErrorPerfil,
  borrarCuenta,
  cargarPerfil,
  guardarFiltroGenero,
  guardarPerfilRemoto,
  renovarUrlFoto,
  retirarConsentimientoSensible,
} from "./perfil-remoto";
import { olvidarBloqueo } from "./bloqueo";
import { limpiarBorradores } from "./borrador";
import {
  borrarCopias,
  copiaSiSinRed,
  desactivarSinConexion,
  fijarDuenoCopias,
  guardarCopia,
  hayRed,
  refrescarCopiaApp,
  sinConexionActivo,
  uidUltimaSesion,
} from "./sin-conexion";
import { empezarOtroCamino } from "./sellos-remoto";
import { apagarGps, olvidarCaminatas } from "./marcha";
import { olvidarInvitacion } from "./invitacion-pendiente";
import { quitarCerca } from "./cerca-remoto";
import { supabase } from "./supabase";

/**
 * Estado del perfil del usuario.
 *
 * - Modo "servidor" (hay Supabase configurado): hace falta sesión; el perfil
 *   vive en la base de datos y la foto en Storage.
 * - Modo "local" (sin Supabase): como en la fase 1, todo en el dispositivo.
 */

export type Resultado = { ok: true } | { ok: false; error: string };

type Estado = {
  cargando: boolean;
  sesion: Session | null;
  perfil: PerfilUsuario | null;
  /** Error al cargar el perfil del servidor (p. ej. sin conexión). */
  errorCarga: string;
  /** Último guardado automático fallido: se muestra para que no se pierda. */
  errorGuardado: string;
  /** Sin red y con el modo sin conexión: se usa la copia guardada en el dispositivo. */
  sinConexion?: boolean;
};

/**
 * Lo mínimo del perfil para usar la app sin red (minimización): sin fecha de
 * nacimiento, género, origen, descripción, motivo ni foto.
 */
function perfilParaCopia(p: PerfilUsuario): PerfilUsuario {
  return { ...p, fechaNacimiento: "", genero: PERFIL_VACIO.genero, foto: "", descripcion: "", origen: "", motivo: PERFIL_VACIO.motivo, soloMujeres: false, enFiltroGenero: null };
}

type PerfilContexto = Estado & {
  modo: "local" | "servidor";
  guardar: (
    p: PerfilUsuario,
    opciones?: { aceptaLegal?: boolean; aceptaSensible?: boolean },
  ) => Promise<Resultado>;
  actualizar: (cambio: (p: PerfilUsuario) => PerfilUsuario) => void;
  /** Elige si sale cuando alguien filtra por su género. */
  elegirFiltroGenero: (salir: boolean) => Promise<Resultado>;
  /** Guarda el viaje terminado y pone el nuevo (en el servidor, todo a la vez). */
  empezarViaje: (viaje: NuevoViaje, visible: boolean) => Promise<Resultado>;
  /** Local: borra el perfil del móvil. Servidor: borra la cuenta entera. */
  borrar: () => Promise<Resultado>;
  cerrarSesion: () => Promise<void>;
  reintentar: () => void;
  /** Retira el consentimiento del dato religioso: el servidor borra el dato. */
  retirarSensible: () => Promise<Resultado>;
};

const Ctx = createContext<PerfilContexto | null>(null);

const ESPERA_GUARDADO_MS = 600;
/** La URL firmada de la foto dura 1 h: la renovamos antes de que caduque. */
const RENOVAR_FOTO_MS = 45 * 60 * 1000;

const SIN_RED_NO_GUARDA = () => tr("Sin conexión: los cambios no se guardan. Inténtalo cuando tengas cobertura.");

function mensaje(e: unknown): string {
  return e instanceof ErrorPerfil ? e.message : tr("Algo ha fallado. Inténtalo de nuevo.");
}

export function PerfilProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({
    cargando: true,
    sesion: null,
    perfil: null,
    errorCarga: "",
    errorGuardado: "",
  });
  const [intento, setIntento] = useState(0);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Perfil del guardado automático que aún no se ha enviado. */
  const pendiente = useRef<PerfilUsuario | null>(null);
  /** Guardado automático ya enviado y aún sin respuesta. */
  const enVuelo = useRef<Promise<unknown> | null>(null);

  // ---------- Carga inicial ----------
  useEffect(() => {
    let vivo = true;

    if (!supabase) {
      AsyncStorage.getItem(CLAVE_PERFIL)
        .then((bruto) => vivo && setEstado((e) => ({ ...e, cargando: false, perfil: parsearPerfil(bruto) })))
        .catch(() => vivo && setEstado((e) => ({ ...e, cargando: false })));
      return () => {
        vivo = false;
      };
    }

    const sb = supabase;
    async function alCambiarSesion(sesion: Session | null) {
      if (!vivo) return;
      if (!sesion) {
        // Sin red no se puede renovar la sesión: con el modo sin conexión se
        // enseña la copia (solo lectura) hasta que vuelva la cobertura.
        let copia: PerfilUsuario | null = null;
        if (!hayRed() && sinConexionActivo()) {
          // Solo la copia de quien tenía la sesión guardada en este navegador.
          fijarDuenoCopias(uidUltimaSesion());
          copia = copiaSiSinRed<PerfilUsuario>("perfil", null);
        } else {
          // Con red, sesión cerrada o caducada: fuera las copias.
          fijarDuenoCopias(null);
          borrarCopias();
        }
        setEstado({ cargando: false, sesion: null, perfil: copia, errorCarga: "", errorGuardado: "", sinConexion: !!copia });
        return;
      }
      fijarDuenoCopias(sesion.user.id);
      setEstado((e) => ({ ...e, cargando: true, sesion }));
      try {
        const perfil = await cargarPerfil(sb, sesion.user.id);
        if (perfil) {
          guardarCopia("perfil", perfilParaCopia(perfil));
          refrescarCopiaApp();
        }
        if (vivo) setEstado({ cargando: false, sesion, perfil, errorCarga: "", errorGuardado: "" });
      } catch (e) {
        // Tu propio perfil: si falla la carga (cobertura débil), vale la copia.
        const copia = copiaSiSinRed<PerfilUsuario>("perfil", null);
        if (vivo)
          setEstado(
            copia
              ? { cargando: false, sesion, perfil: copia, errorCarga: "", errorGuardado: "", sinConexion: true }
              : { cargando: false, sesion, perfil: null, errorCarga: mensaje(e), errorGuardado: "" },
          );
      }
    }

    // Si no se puede leer la sesión guardada (almacén dañado), se entra sin
    // sesión en vez de quedarse en blanco para siempre.
    sb.auth
      .getSession()
      .then(({ data, error }) => {
        // Sin sesión de verdad (no por falta de cobertura): las caminatas eran de otra.
        if (!data.session && !error) void olvidarCaminatas();
        return alCambiarSesion(data.session);
      })
      .catch(() => {
        void apagarGps();
        return alCambiarSesion(null);
      });
    const { data: sub } = sb.auth.onAuthStateChange((evento, sesion) => {
      // El refresco del token no cambia el perfil: evitamos recargarlo.
      if (evento === "SIGNED_IN" || evento === "SIGNED_OUT") {
        // Sesión caducada o retirada: las caminatas son de quien estaba.
        if (evento === "SIGNED_OUT") void olvidarCaminatas();
        alCambiarSesion(sesion);
      }
    });
    return () => {
      vivo = false;
      sub.subscription.unsubscribe();
    };
  }, [intento]);

  const uidSesion = estado.sesion?.user.id;
  // ---------- Actividad: al abrir la app (para no ocultarte por inactividad) ----------
  useEffect(() => {
    if (!supabase || !uidSesion) return;
    const sb = supabase;
    const marcar = () => void sb.rpc("marcar_actividad").then(undefined, () => {});
    marcar();
    const sub = AppState.addEventListener("change", (s) => s === "active" && marcar());
    return () => sub.remove();
  }, [uidSesion]);

  // ---------- Foto: renovar la URL firmada ----------
  useEffect(() => {
    if (!supabase || !uidSesion) return;
    const sb = supabase;
    let vivo = true;
    async function renovar() {
      const url = await renovarUrlFoto(sb, uidSesion!).catch(() => "");
      if (!vivo || !url) return;
      setEstado((e) =>
        e.perfil && !e.perfil.foto.startsWith("data:") ? { ...e, perfil: { ...e.perfil, foto: url } } : e,
      );
    }
    const intervalo = setInterval(renovar, RENOVAR_FOTO_MS);
    const sub = AppState.addEventListener("change", (s) => s === "active" && renovar());
    return () => {
      vivo = false;
      clearInterval(intervalo);
      sub.remove();
    };
  }, [uidSesion]);

  // ---------- Acciones ----------
  const guardar = useCallback<PerfilContexto["guardar"]>(
    async (p, opciones) => {
      try {
        if (!supabase) {
          await AsyncStorage.setItem(CLAVE_PERFIL, JSON.stringify(p));
          setEstado((e) => ({ ...e, perfil: p }));
          return { ok: true };
        }
        // Con la copia sin conexión no se guarda: pisaría lo del servidor con datos viejos.
        if (estado.sinConexion) return { ok: false, error: SIN_RED_NO_GUARDA() };
        const uid = estado.sesion?.user.id;
        if (!uid) return { ok: false, error: tr("Tu sesión ha caducado. Vuelve a entrar.") };
        // `p` ya lleva lo último: un guardado automático pendiente lo pisaría
        // después con datos anteriores (p. ej. el nombre de antes). Si este
        // guardado falla, el pendiente se reenvía para no perder sus cambios.
        const aplazado = pendiente.current;
        if (temporizador.current) clearTimeout(temporizador.current);
        pendiente.current = null;
        // Uno ya enviado tiene que terminar antes, para no llegar después.
        await enVuelo.current?.catch(() => {});
        try {
          const guardado = await guardarPerfilRemoto(supabase, uid, p, opciones);
          setEstado((e) => ({ ...e, perfil: guardado }));
          return { ok: true };
        } catch (e) {
          if (aplazado) {
            const sb = supabase;
            enVuelo.current = guardarPerfilRemoto(sb, uid, aplazado).catch((err) =>
              setEstado((st) => ({ ...st, errorGuardado: mensaje(err) })),
            );
          }
          throw e;
        }
      } catch (e) {
        return { ok: false, error: mensaje(e) };
      }
    },
    [estado.sesion, estado.sinConexion],
  );

  // Los cambios desde las pestañas se guardan solos, sin botón de "guardar".
  // En modo servidor se agrupan: un cambio cada ESPERA_GUARDADO_MS como mucho.
  const actualizar = useCallback<PerfilContexto["actualizar"]>((cambio) => {
    setEstado((prev) => {
      if (!prev.perfil) return prev;
      if (prev.sinConexion) return { ...prev, errorGuardado: SIN_RED_NO_GUARDA() };
      const nuevo = cambio(prev.perfil);
      if (!supabase) {
        AsyncStorage.setItem(CLAVE_PERFIL, JSON.stringify(nuevo)).catch(() => {});
      } else if (prev.sesion) {
        const sb = supabase;
        const uid = prev.sesion.user.id;
        if (temporizador.current) clearTimeout(temporizador.current);
        pendiente.current = nuevo;
        temporizador.current = setTimeout(() => {
          pendiente.current = null;
          enVuelo.current = guardarPerfilRemoto(sb, uid, nuevo)
            .then(() => setEstado((e) => ({ ...e, errorGuardado: "" })))
            .catch((e) => setEstado((st) => ({ ...st, errorGuardado: mensaje(e) })));
        }, ESPERA_GUARDADO_MS);
      }
      return { ...prev, perfil: nuevo };
    });
  }, []);

  const elegirFiltroGenero = useCallback<PerfilContexto["elegirFiltroGenero"]>(
    async (salir) => {
      if (!supabase) {
        actualizar((p) => ({ ...p, enFiltroGenero: salir }));
        return { ok: true };
      }
      if (estado.sinConexion) return { ok: false, error: SIN_RED_NO_GUARDA() };
      const uid = estado.sesion?.user.id;
      if (!uid) return { ok: false, error: tr("Tu sesión ha caducado. Vuelve a entrar.") };
      // Un cambio de género por guardar borraría la elección si llegara después.
      if (temporizador.current) clearTimeout(temporizador.current);
      const aplazado = pendiente.current;
      pendiente.current = null;
      try {
        await enVuelo.current?.catch(() => {});
        if (aplazado) await guardarPerfilRemoto(supabase, uid, aplazado);
        await guardarFiltroGenero(supabase, uid, salir);
        setEstado((e) => (e.perfil ? { ...e, perfil: { ...e.perfil, enFiltroGenero: salir } } : e));
        return { ok: true };
      } catch (e) {
        return { ok: false, error: mensaje(e) };
      }
    },
    [actualizar, estado.sesion, estado.sinConexion],
  );

  const empezarViaje = useCallback<PerfilContexto["empezarViaje"]>(
    async (viaje, visible) => {
      const nuevo = (p: PerfilUsuario): PerfilUsuario => ({ ...p, ...viaje, visible });
      if (!supabase) return estado.perfil ? guardar(nuevo(estado.perfil)) : { ok: false, error: tr("Inténtalo de nuevo.") };
      if (estado.sinConexion) return { ok: false, error: SIN_RED_NO_GUARDA() };
      const uid = estado.sesion?.user.id;
      if (!uid) return { ok: false, error: tr("Tu sesión ha caducado. Vuelve a entrar.") };
      // Lo que quede por guardar lleva el viaje de antes: tiene que llegar primero.
      if (temporizador.current) clearTimeout(temporizador.current);
      const aplazado = pendiente.current;
      pendiente.current = null;
      await enVuelo.current?.catch(() => {});
      try {
        if (aplazado) await guardarPerfilRemoto(supabase, uid, aplazado);
        const error = await empezarOtroCamino(supabase, viaje, visible);
        if (error) throw new ErrorPerfil(error);
        setEstado((e) => (e.perfil ? { ...e, perfil: nuevo(e.perfil), errorGuardado: "" } : e));
        return { ok: true };
      } catch (e) {
        // Puede que sí se guardara y se perdiera la respuesta: se vuelve a pedir
        // el perfil para que un ajuste posterior no reponga el viaje de antes.
        try {
          const perfil = await cargarPerfil(supabase, uid);
          if (perfil) setEstado((st) => ({ ...st, perfil }));
        } catch {
          setIntento((n) => n + 1);
        }
        return { ok: false, error: mensaje(e) };
      }
    },
    [estado.perfil, estado.sesion, estado.sinConexion, guardar],
  );

  const borrar = useCallback<PerfilContexto["borrar"]>(async () => {
    if (temporizador.current) clearTimeout(temporizador.current);
    pendiente.current = null;
    try {
      if (!supabase) {
        await AsyncStorage.removeItem(CLAVE_PERFIL).catch(() => {});
        await olvidarCaminatas();
        setEstado((e) => ({ ...e, perfil: null }));
        return { ok: true };
      }
      const uid = estado.sesion?.user.id;
      if (uid) {
        await borrarCuenta(supabase, uid);
        await olvidarEleccionAvisos(uid);
      }
      await desactivarSinConexion();
      await olvidarBloqueo();
      await olvidarCaminatas();
      olvidarInvitacion();
      limpiarBorradores();
      setEstado({ cargando: false, sesion: null, perfil: null, errorCarga: "", errorGuardado: "" });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: mensaje(e) };
    }
  }, [estado.sesion]);

  const cerrarSesion = useCallback(async () => {
    if (temporizador.current) clearTimeout(temporizador.current);
    pendiente.current = null;
    limpiarBorradores();
    // El modo sin conexión es de esta persona: se quita (y su copia) al salir.
    const quitar = desactivarSinConexion();
    olvidarInvitacion();
    if (supabase) await Promise.all([olvidarEsteDispositivo(supabase), quitarCerca(supabase)]);
    await supabase?.auth.signOut({ scope: "local" });
    await quitar;
    await olvidarBloqueo();
    await olvidarCaminatas();
    borrarCopias();
  }, []);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);

  // Al volver la cobertura, se deja la copia y se carga lo del servidor.
  const conCopia = !!estado.sinConexion;
  useEffect(() => {
    if (!conCopia || typeof window === "undefined" || !window.addEventListener) return;
    const alVolver = () => setIntento((n) => n + 1);
    window.addEventListener("online", alVolver);
    return () => window.removeEventListener("online", alVolver);
  }, [conCopia]);

  const retirarSensible = useCallback<PerfilContexto["retirarSensible"]>(async () => {
    const uid = estado.sesion?.user.id;
    if (!supabase || !uid) return { ok: false, error: tr("Tu sesión ha caducado. Vuelve a entrar.") };
    // Un guardado automático pendiente llevaría aún el motivo religioso y la
    // base de datos lo rechazaría tras la retirada: lo paramos y lo reenviamos
    // ya corregido.
    if (temporizador.current) clearTimeout(temporizador.current);
    const aReenviar = pendiente.current;
    pendiente.current = null;
    try {
      await retirarConsentimientoSensible(supabase, uid);
      setEstado((e) => (e.perfil ? { ...e, perfil: { ...e.perfil, motivo: "desconectar" } } : e));
      if (aReenviar) await guardarPerfilRemoto(supabase, uid, { ...aReenviar, motivo: "desconectar" });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: mensaje(e) };
    }
  }, [estado.sesion]);

  const valor = useMemo<PerfilContexto>(
    () => ({
      ...estado,
      modo: supabase ? "servidor" : "local",
      guardar,
      actualizar,
      elegirFiltroGenero,
      borrar,
      empezarViaje,
      cerrarSesion,
      reintentar,
      retirarSensible,
    }),
    [estado, guardar, actualizar, elegirFiltroGenero, empezarViaje, borrar, cerrarSesion, reintentar, retirarSensible],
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
  return { ...ctx, perfil: ctx.perfil };
}
