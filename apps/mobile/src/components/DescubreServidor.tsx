import {
  C,
  FILTRO_PERSONAS_TODAS,
  TARJETAS_ENTRE_GLOBOS,
  RITMO_LABEL,
  cuantosFiltros,
  formatFecha,
  hoyISO,
  localeApp,
  razonesCompatibilidad,
  rutaPorId,
  salidaPorSemana,
  type Conexion,
  type FiltroPersonas,
  type MotivoDenuncia,
  type TarjetaDescubrir,
  tr,
  type RecuentoRuta,
} from "@compostela/core";
import { router, useFocusEffect } from "expo-router";
import { Bot, Calendar, PartyPopper, Flag, Handshake, MessageCircle, MoreHorizontal, Users, RefreshCw, RotateCcw, ShieldOff, SlidersHorizontal, Sparkles, X, BadgeCheck } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { useBloqueo } from "@/lib/bloqueo";
import { ErrorCerca, activarCerca, cercaHasta, quitarCerca } from "@/lib/cerca-remoto";
import { avisar, confirmar } from "@/lib/dialogos";
import {
  ErrorDescubrir,
  ErrorLimite,
  abrirGlobo,
  bloquear,
  cargarDescubrir,
  decidir,
  denunciar,
  fotosYMas,
  globosPendientes,
  misConexiones,
  recuentoRuta,
  repasarPasados,
  responderGlobo,
} from "@/lib/descubrir-remoto";
import { F, t } from "@/lib/estilo";
import { ofrecerAvisos } from "@/lib/ofrecer-avisos";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { verificadosDe } from "@/lib/verificacion-remoto";
import { AvisoMedidas } from "./AvisoMedidas";
import { AvisoOculto } from "./AvisoOculto";
import { Denunciar } from "./Denunciar";
import { Compatibilidad } from "./Compatibilidad";
import { FiltrosPersonas } from "./FiltrosPersonas";
import { FotoGrande } from "./FotoGrande";
import { Globos } from "./Globos";
import { InvitarAmigos } from "./InvitarAmigos";
import { useEmpezarHoy } from "./EmpezarHoy";
import { TarjetaDeslizable } from "./TarjetaDeslizable";
import { Pantalla } from "./Pantalla";
import { Boton, Etiqueta, Fila, ModoIcon, s } from "./ui";

const msg = (e: unknown) => (e instanceof ErrorDescubrir ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));

/** Descubre con perfiles reales del servidor. */
/** Los bots de prueba siempre se ven como tales, nunca como personas. */
function EtiquetaBot() {
  return (
    <View style={{ flexDirection: "row", marginVertical: 3 }}>
      <Etiqueta fondo={C.goldFuerte} color={C.blanco}>
        {tr("🤖 Bot de prueba")}
      </Etiqueta>
    </View>
  );
}

/** Una tarjeta del mazo; las que salen de un globo no traen compatibilidad. */
type Tarjeta = Omit<TarjetaDescubrir, "puntuacion"> & { puntuacion?: number; globo?: { pasada: boolean } };

/** Se recuerda mientras la app está abierta y solo para la misma cuenta. */
let filtroRecordado: { de: string; filtro: FiltroPersonas; hasta: number } | null = null;

/** El filtro recordado; «cerca» solo mientras siga valiendo en el servidor. */
function recordado(de: string): FiltroPersonas {
  if (filtroRecordado?.de !== de) return FILTRO_PERSONAS_TODAS;
  const { filtro, hasta } = filtroRecordado;
  return filtro.cerca && Date.now() > hasta ? { ...filtro, cerca: false } : filtro;
}

export function DescubreServidor() {
  const { perfil, sesion } = usePerfilSeguro();
  const sb = supabase!;
  const yo = sesion?.user.id ?? "";
  const [filtro, setFiltro] = useState<FiltroPersonas>(() => recordado(yo));
  const [filtrando, setFiltrando] = useState(false);
  const nFiltros = cuantosFiltros(filtro);
  const [mazo, setMazo] = useState<Tarjeta[]>([]);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  /** Las fotos de más de cada persona. */
  const [galerias, setGalerias] = useState<Record<string, string[]>>({});
  /** Quién tiene el perfil verificado (selfie revisado por moderación). */
  const [verificados, setVerificados] = useState<Set<string>>(new Set());
  /** Fotos ya pedidas: al avanzar en el mazo se piden las de las siguientes tarjetas. */
  const fotosPedidas = useRef(new Set<string>());
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  /** A quién se está denunciando: la tarjeta actual o una conexión. */
  const [denunciado, setDenunciado] = useState<{ id: string; usuario: string; conexion: boolean } | null>(null);
  const [conexiones, setConexiones] = useState<Conexion[]>([]);
  /** Conexión recién hecha: se celebra con su propia pantalla. */
  const [conectado, setConectado] = useState<{ id: string; usuario: string } | null>(null);
  const { fase } = useBloqueo();
  /** El último «Pasar», por si fue sin querer. */
  const [ultimoPasado, setUltimoPasado] = useState<Tarjeta | null>(null);
  /** Bloquear y denunciar, a mano pero sin estar siempre a la vista. */
  const [menuAbierto, setMenuAbierto] = useState(false);
  /** Cuánta gente me ha elegido y espera respuesta, y si se están viendo sus globos. */
  const [globos, setGlobos] = useState(0);
  const [verGlobos, setVerGlobos] = useState(false);
  const decididas = useRef(0);

  // Al pasar tarjetas, trae las fotos de las siguientes (de 10 en 10).
  useEffect(() => {
    const faltan = mazo
      .slice(0, 10)
      .map((x) => x.id)
      .filter((id) => !fotosPedidas.current.has(id));
    if (faltan.length === 0) return;
    faltan.forEach((id) => fotosPedidas.current.add(id));
    let vivo = true;
    fotosYMas(sb, faltan)
      .then((f) => {
        if (!vivo) return;
        setFotos((prev) => ({ ...prev, ...f.fotos }));
        setGalerias((prev) => ({ ...prev, ...f.mas }));
      })
      .catch(() => {});
    verificadosDe(sb, faltan)
      .then((v) => vivo && setVerificados((prev) => new Set([...prev, ...v])))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [mazo, sb]);

  // Trae tarjetas, conexiones y fotos. `recarga` vuelve a lanzarlo.
  const [recarga, setRecarga] = useState(0);
  /** Recuento honesto de la ruta (solo números): da contexto cuando hay pocas tarjetas. */
  const [recuento, setRecuento] = useState<RecuentoRuta | null>(null);
  useEffect(() => {
    let vivo = true;
    recuentoRuta(sb)
      .then((r) => vivo && setRecuento(r))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, recarga]);
  useEffect(() => {
    let vivo = true;
    Promise.all([cargarDescubrir(sb, filtro), misConexiones(sb)])
      .then(async ([tarjetas, conex]) => {
        const primeras = tarjetas.slice(0, 10).map((x) => x.id);
        primeras.forEach((id) => fotosPedidas.current.add(id));
        const [f, v] = await Promise.all([fotosYMas(sb, primeras), verificadosDe(sb, primeras)]);
        if (!vivo) return;
        setMazo(tarjetas);
        setConexiones(conex);
        setFotos(f.fotos);
        setGalerias(f.mas);
        setVerificados(v);
        setError("");
      })
      .catch((e) => vivo && setError(msg(e)))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [sb, recarga, filtro]);

  function cargar() {
    setCargando(true);
    setRecarga((n) => n + 1);
  }

  const { pedir: pedirViaje } = useEmpezarHoy();
  const [situando, setSituando] = useState(false);
  /** Hasta cuándo me pueden encontrar: lo dice el servidor, aunque se haya cerrado la app. */
  const [visibleHasta, setVisibleHasta] = useState<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      cercaHasta(sb, yo).then(setVisibleHasta).catch(() => {});
    }, [sb, yo]),
  );

  async function aplicarFiltro(f: FiltroPersonas, enMarcha = !pedirViaje) {
    if (situando) return;
    // Solo quien está de viaje busca gente cerca: si aún no ha salido, se ofrece empezar hoy.
    if (f.cerca && !enMarcha && pedirViaje) return pedirViaje(() => void aplicarFiltro(f, true));
    let hasta: number | null = null;
    if (f.cerca || filtro.cerca || visibleHasta) {
      setSituando(true);
      try {
        if (f.cerca) {
          await activarCerca(sb, perfil.rutaId);
          hasta = await cercaHasta(sb, yo);
        } else if (!(await quitarCerca(sb))) {
          avisar(tr("No se ha podido quitar"), tr("«Cerca de mí» sigue activado. Se quita solo a las 6 horas, o inténtalo de nuevo."));
          return;
        }
        setVisibleHasta(hasta);
      } catch (e) {
        avisar(tr("No se puede buscar cerca"), e instanceof ErrorCerca ? e.message : msg(e));
        return;
      } finally {
        setSituando(false);
      }
    }
    filtroRecordado = { de: yo, filtro: f, hasta: hasta ?? 0 };
    setFiltrando(false);
    setUltimoPasado(null);
    setMenuAbierto(false);
    setFiltro(f);
    cargar();
  }

  // Al volver a esta pestaña (p. ej. desde Chats) se actualiza el contador.
  useFocusEffect(
    useCallback(() => {
      misConexiones(sb).then(setConexiones).catch(() => {});
      globosPendientes(sb).then(setGlobos).catch(() => {});
    }, [sb]),
  );

  const actual = mazo[0];

  function siguiente() {
    setMenuAbierto(false);
    setMazo((m) => m.slice(1));
  }

  async function elegir(tipo: "juntos" | "pasar") {
    if (!actual || ocupado) return;
    setOcupado(true);
    try {
      const mutua = await (actual.globo ? responderGlobo : decidir)(sb, actual.id, tipo);
      if (tipo === "juntos" && !mutua) void ofrecerAvisos("conexion");
      setUltimoPasado(tipo === "pasar" ? actual : null);
      if (mutua) {
        setConectado({ id: actual.id, usuario: actual.usuario });
        setConexiones(await misConexiones(sb));
      }
      siguiente();
      // De vez en cuando, si alguien espera, aparecen los globos.
      const quedan = await globosPendientes(sb);
      setGlobos(quedan);
      decididas.current += 1;
      if (quedan > 0 && !mutua && decididas.current % TARJETAS_ENTRE_GLOBOS === 0) setVerGlobos(true);
    } catch (e) {
      avisar(tr("No se ha podido guardar"), msg(e));
      if (e instanceof ErrorDescubrir && !(e instanceof ErrorLimite)) siguiente();
    } finally {
      setOcupado(false);
    }
  }

  /** Abre un globo: esa persona pasa a ser la primera tarjeta. */
  async function abrir() {
    if (ocupado) return;
    setOcupado(true);
    try {
      const g = await abrirGlobo(sb);
      if (g) {
        const { pasada, ...tarjeta } = g;
        setMazo((m) => [{ ...tarjeta, globo: { pasada } }, ...m.filter((x) => x.id !== g.id)]);
        setUltimoPasado(null);
      } else setGlobos(0);
      setVerGlobos(false);
    } catch (e) {
      avisar(tr("No se ha podido abrir"), msg(e));
    } finally {
      setOcupado(false);
    }
  }

  /** Deshace el último «Pasar»: la tarjeta vuelve al principio del mazo. */
  async function recuperarPasado() {
    const u = ultimoPasado;
    if (!u || ocupado) return;
    setOcupado(true);
    try {
      const { error: e } = await sb.from("interacciones").delete().eq("de_id", yo).eq("a_id", u.id);
      if (e) throw new ErrorDescubrir(tr("No se ha podido deshacer. Inténtalo de nuevo."));
      setMazo((m) => [u, ...m]);
      setUltimoPasado(null);
    } catch (e) {
      avisar(tr("No se ha podido deshacer"), msg(e));
    } finally {
      setOcupado(false);
    }
  }

  function bloquearA(id: string, usuario: string, conexion: boolean) {
    confirmar({
      titulo: tr("Bloquear a {usuario}", { usuario }),
      texto: tr("Dejaréis de veros los dos y se deshará cualquier conexión. No se lo notificaremos."),
      boton: tr("Bloquear"),
      alAceptar: async () => {
        try {
          await bloquear(sb, yo, id);
          if (conexion) setConexiones((cs) => cs.filter((c) => c.id !== id));
          else siguiente();
        } catch (e) {
          avisar(tr("No se ha podido bloquear"), msg(e));
        }
      },
    });
  }

  async function enviarDenuncia(motivo: MotivoDenuncia, detalle: string, tambienBloquear: boolean) {
    if (!denunciado) return null;
    try {
      await denunciar(sb, denunciado.id, motivo, detalle);
      if (tambienBloquear) {
        await bloquear(sb, yo, denunciado.id);
        if (denunciado.conexion) setConexiones((cs) => cs.filter((c) => c.id !== denunciado.id));
      }
      if (!denunciado.conexion) siguiente();
      setDenunciado(null);
      avisar(tr("Denuncia enviada"), tr("Gracias. La revisaremos lo antes posible."));
      return null;
    } catch (e) {
      return msg(e);
    }
  }

  const salida = salidaPorSemana(actual?.semana_inicio ?? null, hoyISO());
  const razones = actual ? razonesCompatibilidad(actual, perfil) : [];

  return (
    <Pantalla>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <View>
          <Text style={t.titulo}>{tr("Gente del Camino")}</Text>
          {recuento ? (
            <Text style={t.ayuda}>
              {recuento.en_ruta === 1
                ? tr("1 peregrino más en tu ruta · {c} en tus fechas", { c: recuento.coinciden >= 50 ? "50+" : recuento.coinciden })
                : tr("{n} peregrinos más en tu ruta · {c} en tus fechas", {
                    // El servidor da tramos: 50 significa «50 o más».
                    n: recuento.en_ruta >= 50 ? "50+" : recuento.en_ruta,
                    c: recuento.coinciden >= 50 ? "50+" : recuento.coinciden,
                  })}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={() => router.navigate("/chats")}
          accessibilityRole="button"
          accessibilityLabel={conexiones.length === 1 ? tr("1 conexión") : tr("{n} conexiones", { n: conexiones.length })}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, padding: 8, borderRadius: 12, backgroundColor: C.skySoft }}
        >
          <Handshake size={16} color={C.sky} />
          <Text style={{ fontFamily: F.heavy, color: C.skyDark }}>{conexiones.length}</Text>
        </Pressable>
      </View>

      <AvisoMedidas />
      <AvisoOculto alAparecer={cargar} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        <Pressable
          onPress={() => setFiltrando((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: filtrando }}
          style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: nFiltros > 0 ? C.goldSoft : C.cardSoft }}
        >
          <SlidersHorizontal size={16} color={nFiltros > 0 ? C.goldDark : C.textDim} />
          <Text style={{ fontFamily: F.heavy, fontSize: 13, color: nFiltros > 0 ? C.goldDark : C.textDim }}>
            {nFiltros > 0 ? tr("Filtros ({n})", { n: nFiltros }) : tr("Filtros")}
          </Text>
        </Pressable>
        {globos > 0 && !actual?.globo ? (
          <Pressable
            onPress={() => {
              setFiltrando(false);
              setVerGlobos((v) => filtrando || !v);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: verGlobos }}
            style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.goldSoft }}
          >
            <PartyPopper size={16} color={C.goldDark} />
            <Text style={{ fontFamily: F.heavy, fontSize: 13, color: C.goldDark }}>
              {tr("Quieren caminar contigo ({n})", { n: globos >= 9 ? "9+" : globos })}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {visibleHasta ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12, paddingLeft: 14, borderRadius: 14, backgroundColor: C.skySoft }}>
          <Text style={[t.dim, { flex: 1, color: C.skyDark }]}>
            {tr("Quien también busque gente cerca puede encontrarte hasta las {hora}.", {
              hora: new Date(visibleHasta).toLocaleTimeString(localeApp(), { hour: "2-digit", minute: "2-digit" }),
            })}
          </Text>
          <Boton variante="texto" onPress={() => void aplicarFiltro({ ...filtro, cerca: false })} disabled={situando}>
            {tr("Quitar")}
          </Boton>
        </View>
      ) : null}

      {filtrando ? (
        <FiltrosPersonas inicial={filtro} onAplicar={aplicarFiltro} ocupado={situando} />
      ) : cargando ? (
        <ActivityIndicator color={C.sky} style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 12 }]}>
          <Text style={[t.ayuda, { textAlign: "center" }]}>{error}</Text>
          <Boton icon={RefreshCw} onPress={cargar}>
            {tr("Reintentar")}
          </Boton>
        </View>
      ) : verGlobos && globos > 0 ? (
        <Globos cuantos={globos} ocupado={ocupado} onAbrir={abrir} onCerrar={() => setVerGlobos(false)} />
      ) : !actual && !perfil.visible ? null : !actual ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 10, borderStyle: "dashed" }]}>
          <Sparkles color={C.gold} />
          <Text style={[t.cuerpo, { textAlign: "center" }]}>
            {filtro.cerca
              ? tr("Ahora no hay nadie cerca que también lo tenga activado.")
              : nFiltros > 0 ? tr("No hay más peregrinos con estos filtros.") : tr("No hay más peregrinos por ahora.")}
          </Text>
          {nFiltros > 0 && (
            <Boton variante="oro" onPress={() => aplicarFiltro(FILTRO_PERSONAS_TODAS)}>
              {tr("Quitar filtros")}
            </Boton>
          )}
          <Text style={[t.ayuda, { textAlign: "center" }]}>
            {tr("Vuelve en unos días: cada vez se apunta más gente.")}
          </Text>
          <Boton variante="suave" icon={RefreshCw} onPress={() => (filtro.cerca ? void aplicarFiltro(filtro) : cargar())} disabled={situando}>
            {tr("Buscar de nuevo")}
          </Boton>
          <Boton
            variante="texto"
            icon={RotateCcw}
            onPress={async () => {
              try {
                await repasarPasados(sb, sesion!.user.id);
                cargar();
              } catch (e) {
                avisar(tr("No se ha podido"), msg(e));
              }
            }}
          >
            {tr("Volver a ver a quien pasé")}
          </Boton>
          <View style={{ alignSelf: "stretch", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12, gap: 8 }}>
            <Text style={[t.ayuda, { textAlign: "center" }]}>
              {tr("Mientras tanto, un grupo es la forma más fácil de no caminar solo.")}
            </Text>
            <Boton variante="oro" icon={Users} onPress={() => router.navigate("/descubre?ver=grupos")}>
              {tr("Ver grupos de tu ruta")}
            </Boton>
          </View>
          <View style={{ alignSelf: "stretch" }}>
            <InvitarAmigos />
          </View>
        </View>
      ) : (
        <>
          <TarjetaDeslizable idTarjeta={actual.id} desactivada={ocupado} onDeslizar={elegir}>
          <View style={[s.tarjeta, { padding: 0, overflow: "hidden" }]}>
            <FotoGrande
              key={actual.id}
              mas={galerias[actual.id]}
              uri={fotos[actual.id]}
              etiqueta={tr("Foto de {usuario}", { usuario: actual.usuario })}
              relleno={actual.es_bot ? <Bot size={96} color={C.enMarca} accessibilityLabel={tr("Bot")} /> : (actual.usuario[0]?.toUpperCase() ?? "")}
              titulo={actual.usuario}
              marca={verificados.has(actual.id) ? <BadgeCheck size={20} color={C.gold} accessibilityLabel={tr("Perfil verificado")} /> : null}
              esquina={
                <Pressable
                  onPress={() => setMenuAbierto((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={tr("Más opciones: bloquear o denunciar")}
                  accessibilityState={{ expanded: menuAbierto }}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(20, 18, 15, 0.62)", alignItems: "center", justifyContent: "center" }}
                >
                  <MoreHorizontal size={20} color={C.blanco} />
                </Pressable>
              }
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <ModoIcon modo={actual.modo} color={C.blanco} />
                <Text style={[t.dim, { color: C.blanco }]}>
                  {tr("{tramo} años", { tramo: actual.edad_tramo })} · {actual.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · {RITMO_LABEL[actual.ritmo]}
                </Text>
              </View>
            </FotoGrande>
            <View style={{ padding: 18, gap: 12 }}>
            {menuAbierto && (
              <View style={{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 10 }}>
                <Boton variante="texto" icon={ShieldOff} onPress={() => bloquearA(actual.id, actual.usuario, false)}>
                  {tr("Bloquear")}
                </Boton>
                <Boton
                  variante="texto"
                  icon={Flag}
                  onPress={() => setDenunciado({ id: actual.id, usuario: actual.usuario, conexion: false })}
                >
                  {tr("Denunciar")}
                </Boton>
              </View>
            )}
            {actual.es_bot && <EtiquetaBot />}
            {actual.globo ? (
              <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 10 }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 13, color: C.goldDark }}>
                  {actual.globo.pasada
                    ? tr("{usuario} quiere caminar contigo. La otra vez elegiste pasar: puedes cambiar de idea.", { usuario: actual.usuario })
                    : tr("{usuario} quiere caminar contigo.", { usuario: actual.usuario })}
                </Text>
              </View>
            ) : null}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <Text style={[t.etiqueta, { letterSpacing: 0 }]}>{rutaPorId(actual.ruta_id).nombre}</Text>
              {actual.ruta_id !== perfil.rutaId ? (
                <Etiqueta fondo={C.cardSoft} color={C.textDim}>
                  {tr("Otra ruta")}
                </Etiqueta>
              ) : null}
            </View>

            {actual.semana_inicio ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Calendar size={13} color={C.textDim} />
                <Text style={t.dim}>
                  {salida === "iniciado"
                    ? tr("Camino iniciado")
                    : salida === "esta-semana"
                      ? tr("Sale esta semana")
                      : tr("Sale la semana del {fecha}", { fecha: formatFecha(actual.semana_inicio) })}
                </Text>
              </View>
            ) : null}

            <Fila>
              {razones.map((r) => (
                <Etiqueta key={r} fondo={r === tr("Sin idioma en común") ? C.coralSoft : C.goldSoft} color={r === tr("Sin idioma en común") ? C.coral : C.goldDark}>
                  {r}
                </Etiqueta>
              ))}
            </Fila>

            {actual.descripcion ? <Text style={[t.cuerpo, { lineHeight: 21 }]}>{actual.descripcion}</Text> : null}
            {actual.puntuacion != null ? <Compatibilidad score={actual.puntuacion} /> : null}

            </View>
          </View>
          </TarjetaDeslizable>

          <View style={{ flexDirection: "row", justifyContent: "center", gap: 24, marginTop: 20 }}>
            <Pressable
              onPress={() => elegir("pasar")}
              disabled={ocupado}
              accessibilityRole="button"
              accessibilityLabel={tr("Pasar")}
              style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.coralSoft, alignItems: "center", justifyContent: "center" }}
            >
              <X color={C.coral} />
            </Pressable>
            <Pressable
              onPress={() => elegir("juntos")}
              disabled={ocupado}
              accessibilityRole="button"
              accessibilityLabel={tr("Caminar juntos")}
              style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" }}
            >
              <Handshake color={C.onGold} />
            </Pressable>
          </View>
          <Text style={[t.ayuda, { textAlign: "center", fontSize: 13, marginTop: 10 }]}>
            {tr("Desliza a la derecha para caminar juntos o a la izquierda para pasar.")}{" "}
            {tr("Si los dos elegís caminar juntos, os veréis la edad exacta y las fechas de salida.")}{" "}
            {tr("Al elegir a alguien, esa persona puede ver que quieres caminar con ella.")}
          </Text>

        </>
      )}

      {/* Fuera del mazo: también sirve si era la última tarjeta. */}
      {ultimoPasado && !cargando && !filtrando && !verGlobos && (
        <View style={{ alignItems: "center", marginTop: 4 }}>
          <Boton variante="texto" icon={RotateCcw} onPress={recuperarPasado} disabled={ocupado}>
            {tr("Volver a ver a {usuario}", { usuario: ultimoPasado.usuario })}
          </Boton>
        </View>
      )}

      <Modal visible={conectado !== null && fase === "abierta"} transparent animationType="fade" onRequestClose={() => setConectado(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0, 20, 70, 0.55)", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <View style={[s.tarjeta, { width: "100%", maxWidth: 380, alignItems: "center", gap: 14, padding: 24 }]}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" }}>
              <Handshake color={C.onGold} size={30} />
            </View>
            <Text style={[t.titulo, { textAlign: "center" }]}>{tr("¡Vais a caminar juntos!")}</Text>
            <Text style={[t.cuerpo, { textAlign: "center" }]}>
              {tr("{usuario} también ha elegido caminar contigo. Ya podéis ver vuestras fechas y escribiros.", { usuario: conectado?.usuario ?? "" })}
            </Text>
            <Boton
              variante="oro"
              icon={MessageCircle}
              onPress={() => {
                const c = conectado;
                setConectado(null);
                if (c) router.push({ pathname: "/chat/[id]", params: { id: c.id } });
              }}
              style={{ alignSelf: "stretch" }}
            >
              {tr("Escribir ahora")}
            </Boton>
            <Boton variante="texto" onPress={() => setConectado(null)}>
              {tr("Seguir descubriendo")}
            </Boton>
          </View>
        </View>
      </Modal>

      <Denunciar
        usuario={denunciado?.usuario ?? ""}
        visible={denunciado !== null}
        onCerrar={() => setDenunciado(null)}
        onEnviar={enviarDenuncia}
      />

    </Pantalla>
  );
}
