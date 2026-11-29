import {
  C,
  RITMO_LABEL,
  formatFecha,
  razonesCompatibilidad,
  rutaPorId,
  type Conexion,
  type MotivoDenuncia,
  type TarjetaDescubrir,
  tr,
  type RecuentoRuta,
} from "@compostela/core";
import { router, useFocusEffect } from "expo-router";
import { Bot, Calendar, Flag, Handshake, MessageCircle, RefreshCw, RotateCcw, ShieldOff, Sparkles, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { avisar, confirmar } from "@/lib/dialogos";
import {
  ErrorDescubrir,
  bloquear,
  cargarDescubrir,
  decidir,
  denunciar,
  deshacerConexion,
  fotosDe,
  misConexiones,
  recuentoRuta,
  repasarPasados,
} from "@/lib/descubrir-remoto";
import { sinLeer } from "@/lib/chat-remoto";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { Denunciar } from "./Denunciar";
import { nombreEtapa } from "./HoyEstoy";
import { Pantalla } from "./Pantalla";
import { Boton, Etiqueta, Fila, ModoIcon, s } from "./ui";

const msg = (e: unknown) => (e instanceof ErrorDescubrir ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));

/** Descubre con perfiles reales del servidor. */
/** Los bots de prueba siempre se ven como tales, nunca como personas. */
function EtiquetaBot() {
  return (
    <View style={{ flexDirection: "row", marginVertical: 3 }}>
      <Etiqueta fondo={C.goldDark} color="#fff">
        {tr("🤖 Bot de prueba")}
      </Etiqueta>
    </View>
  );
}

export function DescubreServidor() {
  const { perfil, sesion } = usePerfilSeguro();
  const sb = supabase!;
  const yo = sesion?.user.id ?? "";
  const [mazo, setMazo] = useState<TarjetaDescubrir[]>([]);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  /** Fotos ya pedidas: al avanzar en el mazo se piden las de las siguientes tarjetas. */
  const fotosPedidas = useRef(new Set<string>());
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  /** A quién se está denunciando: la tarjeta actual o una conexión. */
  const [denunciado, setDenunciado] = useState<{ id: string; usuario: string; conexion: boolean } | null>(null);
  const [conexiones, setConexiones] = useState<Conexion[]>([]);
  const [verConexiones, setVerConexiones] = useState(false);
  const [sinLeerPor, setSinLeerPor] = useState<Record<string, number>>({});
  /** Conexión recién hecha: se celebra con su propia pantalla. */
  const [conectado, setConectado] = useState<{ id: string; usuario: string } | null>(null);
  /** El último «Pasar», por si fue sin querer. */
  const [ultimoPasado, setUltimoPasado] = useState<TarjetaDescubrir | null>(null);

  // Al pasar tarjetas, trae las fotos de las siguientes (de 10 en 10).
  useEffect(() => {
    const faltan = mazo
      .slice(0, 10)
      .map((x) => x.id)
      .filter((id) => !fotosPedidas.current.has(id));
    if (faltan.length === 0) return;
    faltan.forEach((id) => fotosPedidas.current.add(id));
    let vivo = true;
    fotosDe(sb, faltan)
      .then((f) => vivo && setFotos((prev) => ({ ...prev, ...f })))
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
    Promise.all([cargarDescubrir(sb), misConexiones(sb), sinLeer(sb)])
      .then(async ([tarjetas, conex, pendientes]) => {
        const primeras = tarjetas.slice(0, 10).map((x) => x.id);
        primeras.forEach((id) => fotosPedidas.current.add(id));
        const f = await fotosDe(sb, primeras);
        if (!vivo) return;
        setMazo(tarjetas);
        setConexiones(conex);
        setSinLeerPor(pendientes);
        setFotos(f);
        setError("");
      })
      .catch((e) => vivo && setError(msg(e)))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [sb, recarga]);

  function cargar() {
    setCargando(true);
    setRecarga((n) => n + 1);
  }

  // Al volver a esta pestaña (p. ej. desde un chat) se actualizan los avisos.
  useFocusEffect(
    useCallback(() => {
      sinLeer(sb).then(setSinLeerPor).catch(() => {});
    }, [sb]),
  );

  const actual = mazo[0];

  function siguiente() {
    setMazo((m) => m.slice(1));
  }

  async function elegir(tipo: "juntos" | "pasar") {
    if (!actual || ocupado) return;
    setOcupado(true);
    try {
      const mutua = await decidir(sb, actual.id, tipo);
      setUltimoPasado(tipo === "pasar" ? actual : null);
      if (mutua) {
        setConectado({ id: actual.id, usuario: actual.usuario });
        setConexiones(await misConexiones(sb));
      }
      siguiente();
    } catch (e) {
      avisar(tr("No se ha podido guardar"), msg(e));
      if (e instanceof ErrorDescubrir) siguiente();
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

  function deshacer(c: Conexion) {
    confirmar({
      titulo: tr("Dejar de caminar con {usuario}", { usuario: c.usuario }),
      texto: tr("Dejaréis de ver vuestras fechas. No se lo notificaremos."),
      boton: tr("Deshacer"),
      alAceptar: async () => {
        try {
          await deshacerConexion(sb, yo, c.id);
          setConexiones((cs) => cs.filter((x) => x.id !== c.id));
        } catch (e) {
          avisar(tr("No se ha podido deshacer"), msg(e));
        }
      },
    });
  }

  async function enviarDenuncia(motivo: MotivoDenuncia, detalle: string, tambienBloquear: boolean) {
    if (!denunciado) return null;
    try {
      await denunciar(sb, yo, denunciado.id, motivo, detalle);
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

  const razones = actual ? razonesCompatibilidad(actual, perfil) : [];

  return (
    <Pantalla>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <View>
          <Text style={t.etiqueta}>{tr("DESCUBRE")}</Text>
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
          onPress={() => setVerConexiones(true)}
          accessibilityRole="button"
          accessibilityLabel={conexiones.length === 1 ? tr("1 conexión") : tr("{n} conexiones", { n: conexiones.length })}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, padding: 8, borderRadius: 12, backgroundColor: C.skySoft }}
        >
          <Handshake size={16} color={C.sky} />
          <Text style={{ fontFamily: F.heavy, color: C.skyDark }}>{conexiones.length}</Text>
        </Pressable>
      </View>

      {cargando ? (
        <ActivityIndicator color={C.sky} style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 12 }]}>
          <Text style={[t.ayuda, { textAlign: "center" }]}>{error}</Text>
          <Boton icon={RefreshCw} onPress={cargar}>
            {tr("Reintentar")}
          </Boton>
        </View>
      ) : !actual ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 10, borderStyle: "dashed" }]}>
          <Sparkles color={C.gold} />
          <Text style={[t.cuerpo, { textAlign: "center" }]}>
            {tr("No hay más peregrinos por ahora.")}
          </Text>
          <Text style={[t.ayuda, { textAlign: "center" }]}>
            {tr("Vuelve en unos días: cada vez se apunta más gente. Comprueba también que tu perfil es visible.")}
          </Text>
          <Boton variante="suave" icon={RefreshCw} onPress={cargar}>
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
        </View>
      ) : (
        <>
          <View style={[s.tarjeta, { padding: 20, gap: 14 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              {fotos[actual.id] ? (
                <Image
                  source={{ uri: fotos[actual.id] }}
                  accessibilityLabel={tr("Foto de {usuario}", { usuario: actual.usuario })}
                  style={{ width: 72, height: 72, borderRadius: 36 }}
                />
              ) : (
                <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: actual.es_bot ? C.goldDark : C.sky, alignItems: "center", justifyContent: "center" }}>
                  {actual.es_bot ? (
                    <Bot size={34} color="#fff" accessibilityLabel={tr("Bot")} />
                  ) : (
                    <Text style={{ fontFamily: F.display, color: "#fff", fontSize: 26 }}>
                      {actual.usuario[0]?.toUpperCase()}
                    </Text>
                  )}
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.display, fontSize: 20, color: C.text }}>{actual.usuario}</Text>
                {actual.es_bot && <EtiquetaBot />}
                <Text style={t.dim}>{tr("{tramo} años", { tramo: actual.edad_tramo })}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                  <ModoIcon modo={actual.modo} color={C.textDim} />
                  <Text style={t.dim}>
                    {actual.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · {RITMO_LABEL[actual.ritmo]}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2, flexWrap: "wrap" }}>
                  <Text style={[t.etiqueta, { letterSpacing: 0 }]}>{rutaPorId(actual.ruta_id).nombre}</Text>
                  {actual.ruta_id !== perfil.rutaId ? (
                    <Etiqueta fondo={C.cardSoft} color={C.textDim}>
                      {tr("Otra ruta")}
                    </Etiqueta>
                  ) : null}
                </View>
              </View>
            </View>

            {actual.semana_inicio ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Calendar size={13} color={C.textDim} />
                <Text style={t.dim}>{tr("Sale la semana del {fecha}", { fecha: formatFecha(actual.semana_inicio) })}</Text>
              </View>
            ) : null}

            <Fila>
              {actual.cerca_hoy && (
                <Etiqueta fondo={C.sky} color="#fff">
                  {tr("Cerca de ti hoy")}
                </Etiqueta>
              )}
              {razones.map((r) => (
                <Etiqueta key={r} fondo={r === tr("Sin idioma en común") ? C.coralSoft : C.goldSoft} color={r === tr("Sin idioma en común") ? C.coral : C.goldDark}>
                  {r}
                </Etiqueta>
              ))}
            </Fila>

            {actual.descripcion ? <Text style={[t.cuerpo, { lineHeight: 21 }]}>{actual.descripcion}</Text> : null}

            <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 }}>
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
          </View>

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
          <Text style={[t.ayuda, { textAlign: "center", fontSize: 11.5, marginTop: 10 }]}>
            {tr("Si los dos elegís caminar juntos, os veréis la edad exacta y las fechas de salida.")}
          </Text>

        </>
      )}

      {/* Fuera del mazo: también sirve si era la última tarjeta. */}
      {ultimoPasado && !cargando && (
        <View style={{ alignItems: "center", marginTop: 4 }}>
          <Boton variante="texto" icon={RotateCcw} onPress={recuperarPasado} disabled={ocupado}>
            {tr("Volver a ver a {usuario}", { usuario: ultimoPasado.usuario })}
          </Boton>
        </View>
      )}

      <Modal visible={conectado !== null} transparent animationType="fade" onRequestClose={() => setConectado(null)}>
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

      <Modal visible={verConexiones && denunciado === null} animationType="slide" onRequestClose={() => setVerConexiones(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <View style={s.modalCabecera}>
            <Text style={t.titulo}>{tr("Tus conexiones")}</Text>
            <Boton variante="texto" onPress={() => setVerConexiones(false)}>
              {tr("Cerrar")}
            </Boton>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {conexiones.length === 0 ? (
              <Text style={[t.ayuda, { textAlign: "center", marginTop: 24 }]}>
                {tr("Cuando alguien a quien le has dado «Caminar juntos» también te elija, aparecerá aquí.")}
              </Text>
            ) : (
              conexiones.map((c) => (
                <View key={c.id} style={s.tarjeta}>
                  <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text }}>
                    {c.usuario}, {c.edad}
                  </Text>
                  {c.es_bot && <EtiquetaBot />}
                  <Text style={t.dim}>
                    {rutaPorId(c.ruta_id).nombre} · {c.modo === "pie" ? tr("a pie") : tr("en bici")} · {RITMO_LABEL[c.ritmo].toLowerCase()}
                  </Text>
                  {c.fecha_inicio ? (
                    <Text style={[t.ayuda, { marginTop: 4 }]}>
                      {tr("Sale el {fecha_inicio} · {dias} días", { fecha_inicio: formatFecha(c.fecha_inicio), dias: c.dias })}
                    </Text>
                  ) : null}
                  {c.etapa_hoy ? (
                    <View style={{ flexDirection: "row", marginTop: 6 }}>
                      <Etiqueta fondo={C.goldSoft} color={C.goldDark}>
                        {`Hoy: ${nombreEtapa(c.ruta_id, c.etapa_hoy)}`}
                      </Etiqueta>
                    </View>
                  ) : null}
                  {c.descripcion ? <Text style={[t.cuerpo, { marginTop: 8 }]}>{c.descripcion}</Text> : null}
                  <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.line, marginTop: 10, paddingTop: 6 }}>
                    <Boton
                      variante="texto"
                      icon={MessageCircle}
                      onPress={() => {
                        setVerConexiones(false);
                        router.push({ pathname: "/chat/[id]", params: { id: c.id } });
                      }}
                    >
                      {sinLeerPor[c.id]
                        ? (sinLeerPor[c.id] === 1 ? tr("Escribir (1 nuevo)") : tr("Escribir ({n} nuevos)", { n: sinLeerPor[c.id] }))
                        : tr("Escribir")}
                    </Boton>
                    <Boton variante="texto" onPress={() => deshacer(c)}>
                      {tr("Deshacer")}
                    </Boton>
                    <Boton variante="texto" icon={ShieldOff} onPress={() => bloquearA(c.id, c.usuario, true)}>
                      {tr("Bloquear")}
                    </Boton>
                    <Boton
                      variante="texto"
                      icon={Flag}
                      onPress={() => setDenunciado({ id: c.id, usuario: c.usuario, conexion: true })}
                    >
                      {tr("Denunciar")}
                    </Boton>
                  </View>
                </View>
              ))
            )}
            <Text style={[t.ayuda, { fontSize: 11.5, textAlign: "center" }]}>
              {tr("Consejo: la primera vez, quedad en un sitio público y cuéntale a alguien de confianza con quién caminas.")}
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}
