import { C, chatsBurbuja, esEntrenamiento, formatNum, kmQueFaltan, nombreMarcha, tiempoMarcha, tr, type ChatNuevo, type Marcha } from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { useEffect, useSyncExternalStore } from "react";
import { AppState, Linking, Platform } from "react-native";
import { alCambiarBloqueo, conBloqueo } from "./bloqueo";
import { sinLeer } from "./chat-remoto";
import { misConexiones } from "./descubrir-remoto";
import { avisarConAjustes } from "./dialogos";
import { misGrupos } from "./grupos-remoto";
import { supabase } from "./supabase";

/**
 * Ventana flotante con la etapa en marcha y los chats con mensajes nuevos, como
 * la burbuja de WhatsApp. Solo en Android: iPhone no lo permite y en la web no
 * existe (el módulo nativo no está y no se hace nada).
 *
 * Viene activada, pero Android exige que la persona dé el permiso «Mostrar sobre
 * otras apps» en sus Ajustes: se le explica la primera vez que empieza a caminar.
 */
type ModuloBurbuja = {
  tienePermiso(): boolean;
  abrirPermiso(): boolean;
  mostrar(datos: Record<string, unknown>): Promise<void>;
  quitar(): Promise<void>;
  addListener(evento: "alRefrescar" | "alQuitar", f: () => void): { remove(): void };
};
// Las ventanas flotantes de este tipo existen desde Android 8.
const Nativo =
  Platform.OS === "android" && Number(Platform.Version) >= 26 ? requireOptionalNativeModule<ModuloBurbuja>("Burbuja") : null;

const CLAVE = "yagora:burbuja";
const CLAVE_OFRECIDA = "yagora:burbuja-ofrecida";

type Estado = {
  querida: boolean;
  permiso: boolean;
  /** Quitada desde la propia ventana: vuelve la próxima vez que se ponga en marcha. */
  descartada: boolean;
};
let estado: Estado = { querida: true, permiso: Nativo?.tienePermiso() ?? false, descartada: false };
const oyentes = new Set<() => void>();
let marcha: Marcha | null = null;
let dueno: string | null = null;
let chats: ChatNuevo[] = [];
/** Cambia al vaciar los chats: lo que se estuviera consultando deja de valer. */
let consulta = 0;
let reservado = conBloqueo();

function olvidarChats() {
  consulta++;
  chats = [];
}

function cambiar(c: Partial<Estado>) {
  estado = { ...estado, ...c };
  oyentes.forEach((f) => f());
  pintar();
}

function pintar() {
  if (!Nativo) return;
  if (!marcha || marcha.corre === null || !estado.querida || !estado.permiso || estado.descartada) {
    void Nativo.quitar().catch(() => {});
    return;
  }
  const { total, chats: visibles } = chatsBurbuja(chats, reservado);
  void Nativo.mostrar({
    etapa: nombreMarcha(marcha),
    avance: esEntrenamiento(marcha)
      ? tr("{hechos} km hechos", { hechos: formatNum(marcha.km, 2) })
      : tr("{hechos} km hechos · faltan {faltan} km", {
          hechos: formatNum(marcha.km, 2),
          faltan: formatNum(kmQueFaltan(marcha)),
        }),
    tiempoMs: tiempoMarcha(marcha, Date.now()),
    total,
    chats: visibles,
    resumenChats: tr("Mensajes nuevos: {n}", { n: total }),
    abrir: tr("Abrir Yagora"),
    quitar: tr("Quitar"),
    descripcion: tr("Etapa en marcha. Mensajes nuevos: {n}", { n: total }),
    fondo: C.card,
    texto: C.text,
    tenue: C.textDim,
    acento: C.sky,
  }).catch(() => {});
}

/** La llama la etapa en marcha cada vez que cambia. Sin marcha (o en pausa), se quita. */
export function pintarBurbuja(m: Marcha | null, de: string | null) {
  marcha = m;
  if (de !== dueno || !m || m.corre === null) olvidarChats();
  dueno = de;
  if (estado.descartada && (!m || m.corre === null)) return cambiar({ descartada: false });
  pintar();
}

/** Quién ha escrito. Solo nombres y cantidades: el texto de los mensajes no se pide. */
async function mirarChats() {
  const sb = supabase;
  if (!sb || !marcha || !estado.querida || !estado.permiso) return;
  const mia = ++consulta;
  const deQuien = async () => (await sb.auth.getSession()).data.session?.user.id;
  if ((await deQuien()) !== dueno) return;
  const [por, grupos] = await Promise.all([sinLeer(sb), misGrupos(sb)]);
  const personas = Object.keys(por).length ? await misConexiones(sb) : [];
  // Mientras se miraba, ha podido abrir la app, terminar la etapa o cambiar de cuenta.
  if ((await deQuien()) !== dueno || mia !== consulta) return;
  chats = [
    ...personas.map((p) => ({ nombre: p.usuario, cuantos: por[p.id] ?? 0, ruta: `chat/${p.id}` })),
    ...grupos.map((g) => ({ nombre: g.nombre, cuantos: g.sin_leer, ruta: `grupo/${g.id}` })),
  ];
  pintar();
}

if (Nativo) {
  AsyncStorage.getItem(CLAVE)
    .then((v) => v === "0" && cambiar({ querida: false }))
    .catch(() => {});
  Nativo.addListener("alRefrescar", () => void mirarChats().catch(() => {}));
  Nativo.addListener("alQuitar", () => cambiar({ descartada: true }));
  // Al poner el bloqueo, los nombres se van en el momento.
  alCambiarBloqueo(() => {
    if (reservado === conBloqueo()) return;
    reservado = conBloqueo();
    pintar();
  });
  AppState.addEventListener("change", (a) => {
    if (a !== "active") return;
    // Con la app abierta se pueden leer chats o bloquear a alguien: se vuelve a mirar al salir.
    olvidarChats();
    // Vuelve de los Ajustes con el permiso dado, o sin él.
    cambiar({ permiso: Nativo.tienePermiso() });
  });
}

/** Explica el permiso la primera vez. Si dice que no, no se insiste. */
export async function ofrecerBurbuja(): Promise<void> {
  if (!Nativo || !estado.querida || Nativo.tienePermiso()) return;
  if ((await AsyncStorage.getItem(CLAVE_OFRECIDA).catch(() => "1")) === "1") return;
  await AsyncStorage.setItem(CLAVE_OFRECIDA, "1").catch(() => {});
  explicarPermiso();
}

function explicarPermiso() {
  avisarConAjustes(
    tr("Tu etapa, siempre a la vista"),
    tr("Una ventana flotante te enseña la etapa y quién te ha escrito mientras usas otras apps. Android te pide un permiso: busca Yagora, activa «Mostrar sobre otras apps» y vuelve."),
    () => {
      if (!Nativo?.abrirPermiso()) Linking.openSettings().catch(() => {});
    },
  );
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => void oyentes.delete(f);
};
const leer = () => estado;

export function useBurbuja() {
  const e = useSyncExternalStore(suscribir, leer, leer);
  useEffect(() => {
    if (Nativo && Nativo.tienePermiso() !== estado.permiso) cambiar({ permiso: Nativo.tienePermiso() });
  }, []);
  const activa = e.querida && e.permiso && !e.descartada;
  return {
    disponible: Nativo !== null,
    activa,
    cambiar: () => {
      cambiar({ querida: !activa, descartada: false });
      AsyncStorage.setItem(CLAVE, activa ? "0" : "1").catch(() => {});
      if (!activa && !e.permiso) explicarPermiso();
    },
  };
}
