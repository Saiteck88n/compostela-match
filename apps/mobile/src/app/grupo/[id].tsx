import {
  C,
  MAX_MENSAJE,
  avisoCaducidad,
  hoyISO,
  rotuloDia,
  type MensajeGrupo,
  type MiGrupo,
  type MotivoDenuncia,
  tr,
  localeApp,
  type EnlaceMensaje,
} from "@compostela/core";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, MessageCircle, ReceiptEuro, Send } from "lucide-react-native";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Denunciar } from "@/components/Denunciar";
import { GastosGrupo } from "@/components/GastosGrupo";
import { FotoGrupo } from "@/components/FotoGrupo";
import { IntegrantesGrupo } from "@/components/IntegrantesGrupo";
import { fotosDeGrupos } from "@/lib/descubrir-remoto";
import { Quedadas } from "@/components/Quedadas";
import { Segmentos, useSeccion } from "@/components/Segmentos";
import { SeparadorDia } from "@/components/SeparadorDia";
import { AvisoEnlace, primerEnlace, pulsarEnlace, TextoMensaje } from "@/components/EnlacesMensaje";
import { MenuMensaje } from "@/components/MenuMensaje";
import { TraducirMensaje } from "@/components/TraducirMensaje";
import { useTraducirSolo } from "@/lib/traducir-solo";
import { Campo } from "@/components/ui";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import {
  ErrorGrupo,
  denunciarMensajeGrupo,
  enviarMensajeGrupo,
  leerGrupo,
  marcarLeidosGrupo,
  misGrupos,
} from "@/lib/grupos-remoto";
import { usePerfil } from "@/lib/perfil-store";
import { usePlan } from "@/lib/plan";
import { supabase } from "@/lib/supabase";
import { aLaVista, mantenerAlDia } from "@/lib/tiempo-real";

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString(localeApp(), { hour: "2-digit", minute: "2-digit" });

/** Chat de un grupo. Mantén pulsado un mensaje de otra persona para denunciarlo. */
/** Sin servidor (modo local) no hay chats ni moderación: vuelta al inicio. */
export default function ChatGrupo() {
  if (!supabase) return <Redirect href="/" />;
  return <ChatGrupoServidor />;
}

function ChatGrupoServidor() {
  const { id: idTexto } = useLocalSearchParams<{ id: string }>();
  const id = Number(idTexto);
  const sb = supabase!;
  const premium = usePlan()?.premium === true;
  const [grupo, setGrupo] = useState<MiGrupo | null>(null);
  const [foto, setFoto] = useState<string>();
  const nombre = grupo?.nombre ?? "";
  const { sesion } = usePerfil();
  const [recargaGrupo, setRecargaGrupo] = useState(0);
  const [mensajes, setMensajes] = useState<MensajeGrupo[]>([]);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aDenunciar, setADenunciar] = useState<MensajeGrupo | null>(null);
  /** Mensaje que se ha dejado pulsado. */
  const [menuDe, setMenuDe] = useState<MensajeGrupo | null>(null);
  const [enlace, setEnlace] = useState<EnlaceMensaje | null>(null);
  const [sola, setSola] = useTraducirSolo();
  const [recarga, setRecarga] = useState(0);
  const [seccion, setSeccion] = useSeccion(["chat", "gastos"] as const, "chat");
  /** Con los gastos delante no se dan por leídos los mensajes. */
  const enChat = seccion === "chat";

  // El nombre y los integrantes los da el servidor (nunca la URL).
  useEffect(() => {
    let vivo = true;
    misGrupos(sb)
      .then((lista) => {
        if (!vivo) return;
        const g = lista.find((x) => x.id === id) ?? null;
        setGrupo(g);
        return fotosDeGrupos(sb, g?.con_foto ? [id] : []).then((f) => vivo && setFoto(f[id]));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, id, recargaGrupo]);

  useEffect(() => {
    let vivo = true;
    /** Último mensaje ya marcado como leído: no se repite la petición. */
    let marcado = 0;
    const cargar = () =>
      leerGrupo(sb, id)
        .then((m) => {
          if (!vivo) return;
          setMensajes(m);
          setError("");
          const ultimo = m[0]?.id;
          if (ultimo && ultimo > marcado && enChat && aLaVista()) {
            marcarLeidosGrupo(sb, id, ultimo)
              .then(() => {
                marcado = Math.max(marcado, ultimo);
              })
              .catch(() => {});
          }
        })
        .catch((e) => vivo && setError(e instanceof ErrorGrupo ? e.message : tr("No se ha podido cargar.")));
    const parar = mantenerAlDia(["grupo"], cargar);
    return () => {
      vivo = false;
      parar();
    };
  }, [sb, id, recarga, enChat]);

  const aviso = grupo ? avisoCaducidad(grupo, hoyISO()) : null;
  const soloLeer = grupo !== null && !grupo.vigente;

  async function enviar() {
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    try {
      await enviarMensajeGrupo(sb, id, limpio);
      setTexto("");
      setRecarga((n) => n + 1);
    } catch (e) {
      avisar(tr("No se ha enviado"), e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setEnviando(false);
    }
  }

  async function enviarDenuncia(motivo: MotivoDenuncia, detalle: string, tambienBloquear: boolean) {
    if (!aDenunciar) return null;
    try {
      await denunciarMensajeGrupo(sb, aDenunciar.id, motivo, detalle);
      let bloqueado = !tambienBloquear;
      if (tambienBloquear) {
        const { data } = await sb.auth.getUser();
        if (data.user) {
          const { error: e } = await sb
            .from("bloqueos")
            .insert({ bloqueador_id: data.user.id, bloqueado_id: aDenunciar.autor_id });
          bloqueado = !e || e.code === "23505";
        }
      }
      setADenunciar(null);
      setRecarga((n) => n + 1);
      avisar(
        tr("Denuncia enviada"),
        bloqueado
          ? tambienBloquear
            ? tr("Gracias. La revisaremos. Ya no verás sus mensajes.")
            : tr("Gracias. La revisaremos lo antes posible.")
          : tr("Gracias. La revisaremos, pero no se ha podido bloquear: inténtalo de nuevo."),
      );
      return null;
    } catch (e) {
      return e instanceof ErrorGrupo ? e.message : tr("No se ha podido enviar la denuncia.");
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tr("Volver")} hitSlop={10} style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}>
          <ChevronLeft color={C.text} />
        </Pressable>
        {foto && <FotoGrupo nombre={nombre} uri={foto} lado={36} />}
        <Text style={[t.titulo, { flex: 1 }]} numberOfLines={1}>
          {nombre || tr("Grupo")}
        </Text>
        {grupo && grupo.estado === "miembro" && grupo.miembros.length > 0 && (
          <IntegrantesGrupo grupo={grupo} foto={foto} yo={sesion?.user.id ?? ""} alCambiar={() => setRecargaGrupo((n) => n + 1)} />
        )}
      </View>

      {aviso && (
        <Text accessibilityRole="alert" style={[t.cuerpo, { fontSize: 13.5, backgroundColor: C.goldSoft, color: C.goldDark, paddingHorizontal: 16, paddingVertical: 10 }]}>
          {aviso}
        </Text>
      )}

      {grupo?.estado === "miembro" && (
        <View style={{ paddingHorizontal: 12, paddingTop: 10, marginBottom: -12 }}>
          <Segmentos
            opciones={[
              { k: "chat", l: tr("Chat"), Icon: MessageCircle },
              { k: "gastos", l: tr("Gastos"), Icon: ReceiptEuro },
            ]}
            valor={seccion}
            alCambiar={setSeccion}
          />
        </View>
      )}

      {grupo?.estado === "miembro" && !soloLeer && seccion === "chat" && (
        <Quedadas
          donde={{ grupo: id }}
          alProponer={(txt) =>
            enviarMensajeGrupo(sb, id, txt)
              .then(() => setRecarga((n) => n + 1))
              .catch(() => {})
          }
        />
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {seccion === "gastos" && grupo?.estado === "miembro" ? (
          <GastosGrupo sb={sb} grupo={id} soloLeer={soloLeer} />
        ) : (
        <>
        {error ? <Text style={[t.ayuda, { color: C.coral, padding: 16 }]}>{error}</Text> : null}
        <FlatList
          inverted
          data={mensajes}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          ListEmptyComponent={
            // Sin `transform` propio: ya le da la vuelta la lista (ver chat/[id]).
            <Text style={[t.ayuda, { textAlign: "center" }]}>
              {tr("Presentaos y quedad en un sitio público para la primera etapa.")}
            </Text>
          }
          renderItem={({ item, index }) => (
            <View>
              <SeparadorDia texto={rotuloDia(mensajes, index)} />
              <Pressable
                onLongPress={() => setMenuDe(item)}
                accessibilityLabel={`${item.mio ? tr("Tú") : item.autor}: ${item.texto}`}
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
                {!item.mio && (
                  <Text style={{ fontFamily: F.heavy, fontSize: 12, color: C.skyDark, marginBottom: 2 }}>{item.autor}</Text>
                )}
                <TextoMensaje texto={item.texto} mio={item.mio} conMenu={menuDe !== null} onEnlace={setEnlace} onMantener={() => setMenuDe(item)} />
                {!item.mio && <TraducirMensaje texto={item.texto} premium={premium} sola={sola} />}
                <Text style={{ fontFamily: F.body, fontSize: 11, marginTop: 2, color: item.mio ? C.sobreMarca : C.textDim, alignSelf: "flex-end" }}>
                  {hora(item.creado_en)}
                </Text>
              </Pressable>
            </View>
          )}
        />
        {!soloLeer && <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: C.line }}>
          <Campo
            value={texto}
            onChangeText={setTexto}
            placeholder={tr("Escribe al grupo")}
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
        </View>}
        </>
        )}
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
        usuario={aDenunciar?.autor ?? ""}
        visible={aDenunciar !== null}
        onCerrar={() => setADenunciar(null)}
        onEnviar={enviarDenuncia}
      />
    </SafeAreaView>
  );
}
