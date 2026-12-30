import { C, chatsBurbuja, formatNum, kmQueFaltan, tiempoMarcha, tr, type ChatNuevo, type Marcha } from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { conBloqueo } from "./bloqueo";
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
  abrirPermiso(): void;
  mostrar(datos: Record<string, unknown>): Promise<void>;
  quitar(): Promise<void>;
  addListener(evento: "alRefrescar", f: () => void): { remove(): void };
};
const Nativo = requireOptionalNativeModule<ModuloBurbuja>("Burbuja");

const CLAVE = "yagora:burbuja";
const CLAVE_OFRECIDA = "yagora:burbuja-ofrecida";

type Estado = { querida: boolean; permiso: boolean };
let estado: Estado = { querida: true, permiso: Nativo?.tienePermiso() ?? false };
const oyentes = new Set<() => void>();
let marcha: Marcha | null = null;
let chats: ChatNuevo[] = [];

function cambiar(c: Partial<Estado>) {
  estado = { ...estado, ...c };
  oyentes.forEach((f) => f());
  pintar();
}

function pintar() {
  if (!Nativo) return;
  if (!marcha || marcha.corre === null || !estado.querida || !estado.permiso) {
    void Nativo.quitar().catch(() => {});
    return;
  }
  const { total, chats: visibles } = chatsBurbuja(chats, conBloqueo());
  void Nativo.mostrar({
    etapa: `${marcha.desde} → ${marcha.hasta}`,
    avance: tr("{hechos} km hechos · faltan {faltan} km", {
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
export function pintarBurbuja(m: Marcha | null) {
  marcha = m;
  if (!m) chats = [];
  pintar();
}

/** Quién ha escrito. Solo nombres y cantidades: el texto de los mensajes no se pide. */
async function mirarChats() {
  const sb = supabase;
  const inicio = marcha?.inicio;
  if (!sb || inicio === undefined || !estado.querida || !estado.permiso) return;
  const [por, grupos] = await Promise.all([sinLeer(sb), misGrupos(sb)]);
  const personas = Object.keys(por).length ? await misConexiones(sb) : [];
  // Mientras se miraba, ha podido terminar la etapa o cerrar sesión.
  if (marcha?.inicio !== inicio) return;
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
  AppState.addEventListener("change", (a) => {
    // Vuelve de los Ajustes con el permiso dado, o sin él.
    if (a === "active") cambiar({ permiso: Nativo.tienePermiso() });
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
    () => Nativo?.abrirPermiso(),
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
  const activa = e.querida && e.permiso;
  return {
    disponible: Nativo !== null,
    activa,
    cambiar: () => {
      cambiar({ querida: !activa });
      AsyncStorage.setItem(CLAVE, activa ? "0" : "1").catch(() => {});
      if (!activa && !e.permiso) explicarPermiso();
    },
  };
}
