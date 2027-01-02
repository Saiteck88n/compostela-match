import {
  C,
  MAX_MENSAJE,
  rotuloDia,
  rompehielos,
  type MotivoDenuncia,
  tr,
  localeApp,
  type EnlaceMensaje,
} from "@compostela/core";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, EllipsisVertical, Flag, HeartOff, Send, ShieldOff } from "lucide-react-native";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Denunciar } from "@/components/Denunciar";
import { Quedadas } from "@/components/Quedadas";
import { SeparadorDia } from "@/components/SeparadorDia";
import { AvisoEnlace, primerEnlace, pulsarEnlace, TextoMensaje } from "@/components/EnlacesMensaje";
import { MenuMensaje } from "@/components/MenuMensaje";
import { TraducirMensaje } from "@/components/TraducirMensaje";
import { useTraducirSolo } from "@/lib/traducir-solo";
import { useAccionesConexion } from "@/components/acciones-conexion";
import { Boton, Campo, s } from "@/components/ui";
import {
  ErrorChat,
  denunciarMensaje,
  enviarMensaje,
  leerConversacion,
  marcarLeidos,
  nombreConexion,
  type Mensaje,
} from "@/lib/chat-remoto";
import { misConexiones } from "@/lib/descubrir-remoto";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { ofrecerAvisos } from "@/lib/ofrecer-avisos";
import { usePlan } from "@/lib/plan";
import { supabase } from "@/lib/supabase";
import { aLaVista, mantenerAlDia } from "@/lib/tiempo-real";

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString(localeApp(), { hour: "2-digit", minute: "2-digit" });

/** Conversación con una conexión. Mantén pulsado un mensaje recibido para denunciarlo. */
/** Sin servidor (modo local) no hay chats ni moderación: vuelta al inicio. */
export default function Chat() {
  if (!supabase) return <Redirect href="/" />;
  return <ChatServidor />;
}

function ChatServidor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [nombre, setNombre] = useState("");
  const sb = supabase!;
  const premium = usePlan()?.premium === true;
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aDenunciar, setADenunciar] = useState<Mensaje | null>(null);
  /** Mensaje que se ha dejado pulsado. */
  const [menuDe, setMenuDe] = useState<Mensaje | null>(null);
  const [enlace, setEnlace] = useState<EnlaceMensaje | null>(null);
  const [sola, setSola] = useTraducirSolo();
  const [recarga, setRecarga] = useState(0);
  const { perfil, sesion } = usePerfilSeguro();
  const [menu, setMenu] = useState(false);
  const acciones = useAccionesConexion(sesion?.user.id ?? "", () => (router.canGoBack() ? router.back() : router.replace("/chats")));
  /** Cierra el menú y hace lo elegido con esta persona. */
  const elegir = (accion: (p: { id: string; usuario: string }) => void) => () => {
    setMenu(false);
    accion({ id, usuario: nombre || tr("esta persona") });
  };
  /** Ideas para el primer mensaje, según lo que tenéis en común. */
  const [ideas, setIdeas] = useState<string[]>([]);

  useEffect(() => {
    let vivo = true;
    nombreConexion(sb, id)
      .then((n) => vivo && setNombre(n ?? ""))
      .catch(() => {});
    misConexiones(sb)
      .then((cs) => {
        const c = cs.find((x) => x.id === id);
        if (vivo && c) setIdeas(rompehielos(c, { fechaInicio: perfil.fechaInicio, modo: perfil.modo }));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, id, perfil.fechaInicio, perfil.modo]);

  // Se carga al entrar y cada vez que hay algo nuevo (mensaje o «leído»).
  // Solo se marca "leído" si la pantalla se está viendo de verdad.
  useEffect(() => {
    let vivo = true;
    /** Último mensaje ya marcado como leído: no se repite la petición. */
    let marcado = 0;
    const cargar = () =>
      leerConversacion(sb, id)
        .then((m) => {
          if (!vivo) return;
          setMensajes(m);
          setError("");
          const ultimoRecibido = m.find((x) => !x.mio)?.id;
          if (ultimoRecibido && ultimoRecibido > marcado && aLaVista()) {
            marcarLeidos(sb, id, ultimoRecibido)
              .then(() => {
                marcado = Math.max(marcado, ultimoRecibido);
              })
              .catch(() => {});
          }
        })
        .catch((e) => vivo && setError(e instanceof ErrorChat ? e.message : tr("No se ha podido cargar.")));
    const parar = mantenerAlDia(["chat"], cargar);
    return () => {
      vivo = false;
      parar();
    };
  }, [sb, id, recarga]);

  async function enviar() {
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    try {
      await enviarMensaje(sb, id, limpio);
      setTexto("");
      void ofrecerAvisos("mensaje");
      setRecarga((n) => n + 1);
    } catch (e) {
      avisar(tr("No se ha enviado"), e instanceof ErrorChat ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setEnviando(false);
    }
  }

  async function enviarDenuncia(motivo: MotivoDenuncia, detalle: string, tambienBloquear: boolean) {
    if (!aDenunciar) return null;
    try {
      await denunciarMensaje(sb, aDenunciar.id, motivo, detalle);
      let bloqueado = !tambienBloquear;
      if (tambienBloquear) {
        const { data } = await sb.auth.getUser();
        if (data.user) {
          const { error: e } = await sb.from("bloqueos").insert({ bloqueador_id: data.user.id, bloqueado_id: id });
          bloqueado = !e || e.code === "23505";
        }
      }
      setADenunciar(null);
      avisar(
        tr("Denuncia enviada"),
        bloqueado
          ? tr("Gracias. La revisaremos lo antes posible.")
          : tr("Gracias. La revisaremos, pero no se ha podido bloquear: inténtalo desde Conexiones."),
      );
      if (tambienBloquear) router.back();
      return null;
    } catch (e) {
      return e instanceof ErrorChat ? e.message : tr("No se ha podido enviar la denuncia.");
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tr("Volver")} hitSlop={10} style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}>
          <ChevronLeft color={C.text} />
        </Pressable>
        <Text style={[t.titulo, { flex: 1 }]} numberOfLines={1}>
          {nombre || tr("Conversación")}
        </Text>
          <Pressable
            onPress={() => setMenu((m) => !m)}
            accessibilityRole="button"
            accessibilityLabel={tr("Más opciones")}
            accessibilityState={{ expanded: menu }}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <EllipsisVertical color={C.text} />
          </Pressable>
      </View>

      <Quedadas
        donde={{ con: id }}
        alProponer={(txt) =>
          enviarMensaje(sb, id, txt)
            .then(() => setRecarga((n) => n + 1))
            .catch(() => {})
        }
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {error ? <Text style={[t.ayuda, { color: C.coral, padding: 16 }]}>{error}</Text> : null}
        <FlatList
          inverted
          data={mensajes}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          ListEmptyComponent={
            // Sin `transform` propio: la lista invertida ya le da la vuelta, y en
            // Android de otra forma que en iPhone (el nuestro lo dejaba en espejo).
            <View style={{ gap: 10 }}>
              <Text style={[t.ayuda, { textAlign: "center" }]}>
                {tr("Saluda y proponed dónde empezar a caminar. La primera vez, quedad en un sitio público.")}
              </Text>
              {ideas.length > 0 && <Text style={[t.etiqueta, { textAlign: "center", marginTop: 6 }]}>{tr("IDEAS PARA EMPEZAR")}</Text>}
              {ideas.map((idea) => (
                <Pressable
                  key={idea}
                  onPress={() => setTexto(idea)}
                  accessibilityRole="button"
                  accessibilityHint={tr("Escribe esta idea en el mensaje para que la edites o la envíes")}
                  style={{ alignSelf: "center", maxWidth: "90%", backgroundColor: C.goldSoft, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 }}
                >
                  <Text style={{ fontFamily: F.body, fontSize: 14, color: C.text }}>{idea}</Text>
                </Pressable>
              ))}
            </View>
          }
          renderItem={({ item, index }) => (
            <View>
              <SeparadorDia texto={rotuloDia(mensajes, index)} />
              <Pressable
                onLongPress={() => setMenuDe(item)}
                accessibilityLabel={`${item.mio ? tr("Tú") : nombre}: ${item.texto}`}
                accessibilityHint={tr("Mantén pulsado para traducir, copiar o denunciar")}
                accessibilityActions={[
                  { name: "longpress", label: tr("Opciones del mensaje") },
                  ...(primerEnlace(item.texto) ? [{ name: "enlace", label: tr("Abrir enlace") }] : []),
                ]}
                onAccessibilityAction={(e) => {
                  const suyo = e.nativeEvent.actionName === "enlace" && primerEnlace(item.texto);
                  if (suyo) pulsarEnlace(suyo, setEnlace);
                  else setMenuDe(item);
                }}
                style={{
                  alignSelf: item.mio ? "flex-end" : "flex-start",
                  maxWidth: "80%",
                  backgroundColor: item.mio ? C.marca : C.card,
                  borderWidth: item.mio ? 0 : 1,
                  borderColor: C.line,
                  borderRadius: 16,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <TextoMensaje texto={item.texto} mio={item.mio} conMenu={menuDe !== null} onEnlace={setEnlace} onMantener={() => setMenuDe(item)} />
                {!item.mio && <TraducirMensaje texto={item.texto} premium={premium} sola={sola} />}
                <Text style={{ fontFamily: F.body, fontSize: 11, marginTop: 2, color: item.mio ? C.sobreMarca : C.textDim, alignSelf: "flex-end" }}>
                  {hora(item.creado_en)}
                  {item.mio ? (item.leido ? tr(" · leído") : tr(" · enviado")) : ""}
                </Text>
              </Pressable>
            </View>
          )}
        />
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: C.line }}>
          <Campo
            value={texto}
            onChangeText={setTexto}
            placeholder={tr("Escribe un mensaje")}
            multiline
            maxLength={MAX_MENSAJE}
            accessibilityLabel={tr("Mensaje")}
            style={{ flex: 1, maxHeight: 120 }}
          />
          <Pressable
            onPress={enviar}
            disabled={!texto.trim() || enviando}
            accessibilityRole="button"
            accessibilityLabel={tr("Enviar")}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: C.gold,
              alignItems: "center",
              justifyContent: "center",
              opacity: !texto.trim() || enviando ? 0.5 : 1,
            }}
          >
            <Send size={18} color={C.onGold} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <AvisoEnlace enlace={enlace} onCerrar={() => setEnlace(null)} />
      {menuDe && (
        <MenuMensaje
          mensaje={menuDe}
          premium={premium}
          sola={sola}
          onSola={setSola}
          onCerrar={() => setMenuDe(null)}
          onDenunciar={() => {
            setADenunciar(menuDe);
            setMenuDe(null);
          }}
        />
      )}
      <Denunciar
        usuario={nombre}
        visible={aDenunciar !== null}
        onCerrar={() => setADenunciar(null)}
        onEnviar={enviarDenuncia}
      />
      {acciones.dialogo}

      {menu && (
        // Al final para quedar por encima de todo; tocar fuera lo cierra.
        <SafeAreaView edges={["top"]} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
          <Pressable
            onPress={() => setMenu(false)}
            accessibilityRole="button"
            accessibilityLabel={tr("Cerrar")}
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <View style={[s.tarjeta, { alignSelf: "flex-end", marginTop: 60, marginRight: 12, padding: 6, alignItems: "flex-start", boxShadow: "0 6px 20px rgba(0, 20, 70, 0.18)" }]}>
            <Boton variante="texto" icon={HeartOff} onPress={elegir(acciones.deshacer)}>
              {tr("Deshacer conexión")}
            </Boton>
            <Boton variante="texto" icon={ShieldOff} onPress={elegir(acciones.bloquearA)}>
              {tr("Bloquear")}
            </Boton>
            <Boton variante="texto" icon={Flag} onPress={elegir(acciones.denunciarA)}>
              {tr("Denunciar")}
            </Boton>
          </View>
        </SafeAreaView>
      )}
    </SafeAreaView>
  );
}
