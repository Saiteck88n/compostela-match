import { C, RITMO_LABEL, formatFecha, localeApp, rutaPorId, tr, type Conexion, type MotivoDenuncia } from "@compostela/core";
import { router, useFocusEffect } from "expo-router";
import { Bot, ChevronRight, Flag, Handshake, MessageCircle, RefreshCw, ShieldOff, Sparkles } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { sinLeer, ultimosMensajes, type UltimoMensaje } from "@/lib/chat-remoto";
import { avisar, confirmar } from "@/lib/dialogos";
import { ErrorDescubrir, bloquear, denunciar, deshacerConexion, fotosDe, misConexiones } from "@/lib/descubrir-remoto";
import { F, t } from "@/lib/estilo";
import { ErrorGrupo, responderSolicitudChat, solicitudesChat, type SolicitudChat } from "@/lib/grupos-remoto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { SIN_RESPUESTAS, respuestasSinVer } from "@/lib/quedadas-remoto";
import { supabase } from "@/lib/supabase";
import { mantenerAlDia } from "@/lib/tiempo-real";
import { Denunciar } from "./Denunciar";
import { nombreEtapa } from "./HoyEstoy";
import { InsigniaQuedada, textoRespuestas } from "./InsigniaQuedada";
import { Pantalla } from "./Pantalla";
import { Boton, Etiqueta, s } from "./ui";

/** «14:05» si es de hoy; si no, la fecha corta. */
function cuando(iso: string) {
  const d = new Date(iso);
  const hoy = new Date();
  return d.toDateString() === hoy.toDateString()
    ? d.toLocaleTimeString(localeApp(), { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString(localeApp(), { day: "numeric", month: "short" });
}

const msg = (e: unknown) => (e instanceof ErrorDescubrir ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));

/** Chats: la gente con la que has conectado, con quien te ha escrito arriba. */
export function ConexionesServidor() {
  const { sesion } = usePerfilSeguro();
  const sb = supabase!;
  const yo = sesion?.user.id ?? "";
  const [conexiones, setConexiones] = useState<Conexion[]>([]);
  const [pendientes, setPendientes] = useState<Record<string, number>>({});
  /** Respuestas a quedadas que aún no has visto, por conexión. */
  const [respuestas, setRespuestas] = useState<Record<string, number>>(SIN_RESPUESTAS.chats);
  const [ultimos, setUltimos] = useState<Record<string, UltimoMensaje>>({});
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  /** Conexión con las opciones abiertas (deshacer, bloquear, denunciar). */
  const [abierta, setAbierta] = useState<string | null>(null);
  const [denunciado, setDenunciado] = useState<{ id: string; usuario: string } | null>(null);
  const [recarga, setRecarga] = useState(0);
  /** Quien te propone hablar a solas desde un grupo. */
  const [solicitudes, setSolicitudes] = useState<SolicitudChat[]>([]);

  // Cada vez que se vuelve a la pestaña (p. ej. desde un chat) y cuando hay algo nuevo.
  useFocusEffect(
    useCallback(() => {
      let vivo = true;
      /** Solo cuenta la última carga: una anterior más lenta no pisa lo nuevo. */
      let vez = 0;
      void recarga; // «Reintentar» vuelve a lanzar la carga.
      const cargar = () => {
        const esta = ++vez;
        const vale = () => vivo && esta === vez;
        solicitudesChat(sb)
          .then((sol) => vale() && setSolicitudes(sol))
          .catch(() => {});
        Promise.all([misConexiones(sb), sinLeer(sb), ultimosMensajes(sb), respuestasSinVer(sb)])
          .then(async ([conex, sinLeerPor, ult, resp]) => {
            if (!vale()) return;
            setConexiones(conex);
            setPendientes(sinLeerPor);
            setRespuestas(resp.chats);
            setUltimos(ult);
            setError("");
            // Las fotos van firmadas: solo se piden si ha cambiado la gente.
            const ids = conex.map((c) => c.id).slice(0, 50);
            const clave = ids.slice().sort().join();
            if (!ids.length || clave === fotosPedidas) return;
            const f = await fotosDe(sb, ids).catch(() => null);
            if (!vivo || !f) return;
            fotosPedidas = clave;
            setFotos(f);
          })
          .catch((e) => vale() && setError(msg(e)))
          .finally(() => vivo && setCargando(false));
      };
      let fotosPedidas = "";
      const parar = mantenerAlDia(["chat", "quedada"], cargar);
      return () => {
        vivo = false;
        parar();
      };
    }, [sb, recarga]),
  );

  // Primero quien te ha escrito o contestado; luego, las conexiones más recientes.
  const novedades = (id: string) => (pendientes[id] ?? 0) + (respuestas[id] ?? 0);
  const ordenadas = [...conexiones].sort(
    (a, b) =>
      novedades(b.id) - novedades(a.id) ||
      (ultimos[b.id]?.creado_en ?? b.conectados_desde ?? "").localeCompare(ultimos[a.id]?.creado_en ?? a.conectados_desde ?? ""),
  );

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

  async function responder(sol: SolicitudChat, aceptar: boolean) {
    try {
      const conectados = await responderSolicitudChat(sb, sol.id, aceptar);
      setSolicitudes((ss) => ss.filter((x) => x.id !== sol.id));
      if (conectados) router.push({ pathname: "/chat/[id]", params: { id: sol.id } });
      else setRecarga((n) => n + 1);
    } catch (e) {
      avisar(tr("No se ha podido responder"), e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));
      setRecarga((n) => n + 1);
    }
  }

  function bloquearA(c: Conexion) {
    confirmar({
      titulo: tr("Bloquear a {usuario}", { usuario: c.usuario }),
      texto: tr("Dejaréis de veros los dos y se deshará cualquier conexión. No se lo notificaremos."),
      boton: tr("Bloquear"),
      alAceptar: async () => {
        try {
          await bloquear(sb, yo, c.id);
          setConexiones((cs) => cs.filter((x) => x.id !== c.id));
        } catch (e) {
          avisar(tr("No se ha podido bloquear"), msg(e));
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
        setConexiones((cs) => cs.filter((c) => c.id !== denunciado.id));
      }
      setDenunciado(null);
      avisar(tr("Denuncia enviada"), tr("Gracias. La revisaremos lo antes posible."));
      return null;
    } catch (e) {
      return msg(e);
    }
  }

  return (
    <Pantalla>
      <View style={{ marginBottom: 16 }}>
        <Text style={t.etiqueta}>{tr("CHATS")}</Text>
        <Text style={t.titulo}>{tr("Tus conexiones")}</Text>
        <Text style={t.ayuda}>{tr("La gente con la que has decidido caminar. Toca para escribir.")}</Text>
      </View>

      {solicitudes.length > 0 && (
        <View style={{ gap: 10, marginBottom: 20 }}>
          <Text style={t.etiqueta}>{tr("QUIEREN HABLAR CONTIGO A SOLAS")}</Text>
          {solicitudes.map((sol) => (
            <View key={sol.id} style={[s.tarjeta, { gap: 10 }]}>
              <Text style={t.cuerpo}>
                {sol.grupo
                  ? tr("{usuario}, del grupo «{grupo}», quiere hablar contigo a solas.", { usuario: sol.usuario, grupo: sol.grupo })
                  : tr("{usuario} quiere hablar contigo a solas.", { usuario: sol.usuario })}
              </Text>
              <Text style={t.ayuda}>{tr("Si lo ignoras, no se le avisará y no podrá volver a pedírtelo.")}</Text>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                <Boton icon={MessageCircle} onPress={() => responder(sol, true)}>
                  {tr("Aceptar")}
                </Boton>
                <Boton variante="suave" onPress={() => responder(sol, false)}>
                  {tr("Ignorar")}
                </Boton>
                <Boton variante="texto" icon={Flag} onPress={() => setDenunciado({ id: sol.id, usuario: sol.usuario })}>
                  {tr("Denunciar")}
                </Boton>
              </View>
            </View>
          ))}
        </View>
      )}

      {cargando ? (
        <ActivityIndicator color={C.sky} style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 12 }]}>
          <Text style={[t.ayuda, { textAlign: "center" }]}>{error}</Text>
          <Boton
            icon={RefreshCw}
            onPress={() => {
              setCargando(true);
              setRecarga((n) => n + 1);
            }}
          >
            {tr("Reintentar")}
          </Boton>
        </View>
      ) : ordenadas.length === 0 ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 10, borderStyle: "dashed" }]}>
          <Handshake color={C.gold} />
          <Text style={[t.cuerpo, { textAlign: "center" }]}>{tr("Aún no tienes conexiones.")}</Text>
          <Text style={[t.ayuda, { textAlign: "center" }]}>
            {tr("Cuando alguien a quien le has dado «Caminar juntos» también te elija, aparecerá aquí.")}
          </Text>
          <Boton variante="suave" icon={Sparkles} onPress={() => router.navigate("/descubre")}>
            {tr("Ir a Descubre")}
          </Boton>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {ordenadas.map((c) => {
            const nuevos = pendientes[c.id] ?? 0;
            const contestadas = respuestas[c.id] ?? 0;
            const abiertaEsta = abierta === c.id;
            return (
              <View key={c.id} style={[s.tarjeta, { padding: 0, overflow: "hidden" }]}>
                <Pressable
                  onPress={() => router.push({ pathname: "/chat/[id]", params: { id: c.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={
                    (nuevos === 1
                      ? tr("Abrir chat con {usuario}, 1 mensaje nuevo", { usuario: c.usuario })
                      : nuevos
                      ? tr("Abrir chat con {usuario}, {n} mensajes nuevos", { usuario: c.usuario, n: nuevos })
                      : tr("Abrir chat con {usuario}", { usuario: c.usuario })) +
                    (contestadas ? `. ${textoRespuestas(contestadas)}` : "")
                  }
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    padding: 14,
                    backgroundColor: pressed ? C.skySoft : "transparent",
                  })}
                >
                  {fotos[c.id] ? (
                    <Image source={{ uri: fotos[c.id] }} style={{ width: 52, height: 52, borderRadius: 26 }} />
                  ) : (
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 26,
                        backgroundColor: c.es_bot ? C.goldDark : C.sky,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {c.es_bot ? (
                        <Bot size={26} color={C.blanco} />
                      ) : (
                        <Text style={{ fontFamily: F.display, color: C.blanco, fontSize: 20 }}>{c.usuario[0]?.toUpperCase()}</Text>
                      )}
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text }} numberOfLines={1}>
                      {c.usuario}, {c.edad}
                    </Text>
                    <Text style={t.dim} numberOfLines={1}>
                      {rutaPorId(c.ruta_id).nombre} · {c.modo === "pie" ? tr("a pie") : tr("en bici")} ·{" "}
                      {RITMO_LABEL[c.ritmo].toLowerCase()}
                    </Text>
                    <Text
                      style={[t.cuerpo, { fontSize: 14, color: nuevos ? C.text : C.textDim, fontFamily: nuevos ? F.bold : F.body }]}
                      numberOfLines={1}
                    >
                      {ultimos[c.id]
                        ? `${ultimos[c.id].mio ? tr("Tú: ") : ""}${ultimos[c.id].texto} · ${cuando(ultimos[c.id].creado_en)}`
                        : tr("Aún no habéis hablado: ¡saluda!")}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                      {c.es_bot && (
                        <Etiqueta fondo={C.goldDark} color={C.blanco}>
                          {tr("🤖 Bot de prueba")}
                        </Etiqueta>
                      )}
                      {c.etapa_hoy ? (
                        <Etiqueta fondo={C.goldSoft} color={C.goldDark}>
                          {tr("Hoy: {etapa}", { etapa: nombreEtapa(c.ruta_id, c.etapa_hoy) })}
                        </Etiqueta>
                      ) : c.fecha_inicio ? (
                        <Etiqueta fondo={C.cardSoft} color={C.textDim}>
                          {tr("Sale el {fecha_inicio} · {dias} días", { fecha_inicio: formatFecha(c.fecha_inicio), dias: c.dias })}
                        </Etiqueta>
                      ) : null}
                    </View>
                  </View>
                  <InsigniaQuedada n={contestadas} />
                  {nuevos > 0 ? (
                    <View
                      style={{
                        minWidth: 24,
                        height: 24,
                        borderRadius: 12,
                        paddingHorizontal: 6,
                        backgroundColor: C.coral,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontFamily: F.heavy, fontSize: 12, color: C.blanco }}>{nuevos > 9 ? "9+" : nuevos}</Text>
                    </View>
                  ) : contestadas ? null : (
                    <MessageCircle size={20} color={C.sky} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() => setAbierta(abiertaEsta ? null : c.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: abiertaEsta }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    paddingHorizontal: 14,
                    minHeight: 36,
                    borderTopWidth: 1,
                    borderTopColor: C.line,
                  }}
                >
                  <Text style={[t.ayuda, { fontSize: 12, flex: 1 }]}>{tr("Más opciones")}</Text>
                  <ChevronRight size={14} color={C.textDim} style={{ transform: [{ rotate: abiertaEsta ? "90deg" : "0deg" }] }} />
                </Pressable>
                {abiertaEsta && (
                  <View style={{ paddingHorizontal: 14, paddingBottom: 10, gap: 4 }}>
                    {c.descripcion ? <Text style={[t.cuerpo, { marginBottom: 4 }]}>{c.descripcion}</Text> : null}
                    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
                      <Boton variante="texto" onPress={() => deshacer(c)}>
                        {tr("Deshacer")}
                      </Boton>
                      <Boton variante="texto" icon={ShieldOff} onPress={() => bloquearA(c)}>
                        {tr("Bloquear")}
                      </Boton>
                      <Boton variante="texto" icon={Flag} onPress={() => setDenunciado({ id: c.id, usuario: c.usuario })}>
                        {tr("Denunciar")}
                      </Boton>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
          <Text style={[t.ayuda, { fontSize: 13, textAlign: "center", marginTop: 4 }]}>
            {tr("Consejo: la primera vez, quedad en un sitio público y cuéntale a alguien de confianza con quién caminas.")}
          </Text>
        </View>
      )}

      <Denunciar
        usuario={denunciado?.usuario ?? ""}
        visible={denunciado !== null}
        onCerrar={() => setDenunciado(null)}
        onEnviar={enviarDenuncia}
      />
    </Pantalla>
  );
}
