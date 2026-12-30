import { C, tr } from "@compostela/core";
import { Copy, Flag, Languages, Share2 } from "lucide-react-native";
import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { F, t } from "@/lib/estilo";
import { traducirMensaje, traductorDisponible } from "@/lib/traducir";
import { Boton, OpcionCard } from "./ui";

/**
 * Menú al dejar pulsado un mensaje: traducir, copiar y, si es de otra persona,
 * denunciar. Si este dispositivo no sabe traducir sin enviar el texto a nadie,
 * se dice y se ofrece llevárselo al traductor que cada cual use.
 */
export function MenuMensaje({
  mensaje,
  premium,
  sola,
  onSola,
  onCerrar,
  onDenunciar,
}: {
  mensaje: { texto: string; mio: boolean };
  premium: boolean;
  /** Traducción automática encendida, y cómo cambiarla. */
  sola: boolean;
  onSola: (v: boolean) => void;
  onCerrar: () => void;
  onDenunciar: () => void;
}) {
  const [aviso, setAviso] = useState("");
  const [traduccion, setTraduccion] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const puede = traductorDisponible();
  const enWeb = Platform.OS === "web";

  async function traducir() {
    setOcupado(true);
    setAviso(tr("Traduciendo…"));
    try {
      const x = await traducirMensaje(mensaje.texto);
      setTraduccion(x ?? "");
      setAviso(x === null ? tr("Ya está en tu idioma") : "");
    } catch {
      setAviso(tr("No se ha podido traducir"));
    } finally {
      setOcupado(false);
    }
  }

  async function copiar() {
    try {
      if (enWeb) {
        await navigator.clipboard.writeText(mensaje.texto);
        setAviso(tr("Mensaje copiado."));
      } else await Share.share({ message: mensaje.texto });
    } catch {
      setAviso(tr("No se ha podido copiar. Selecciona el texto y cópialo a mano."));
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          onPress={onCerrar}
          accessibilityRole="button"
          accessibilityLabel={tr("Cerrar")}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(10, 20, 30, 0.55)" }}
        />
        <SafeAreaView edges={["bottom"]} style={{ backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: "80%" }}>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 10, width: "100%", maxWidth: 620, alignSelf: "center" }}>
            <Text selectable style={{ fontFamily: F.body, fontSize: 16, lineHeight: 23, color: C.text }}>{mensaje.texto}</Text>
            {traduccion ? (
              <View style={{ backgroundColor: C.goldSoft, borderRadius: 14, padding: 12, gap: 4 }}>
                <Text style={t.etiqueta}>{tr("TRADUCCIÓN")}</Text>
                <Text selectable style={{ fontFamily: F.body, fontSize: 16, lineHeight: 23, color: C.text }}>{traduccion}</Text>
              </View>
            ) : null}
            {aviso ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.bold, fontSize: 14, color: C.text }}>{aviso}</Text> : null}
            {premium && puede && !traduccion ? (
              <Boton variante="oro" icon={Languages} onPress={traducir} disabled={ocupado}>{tr("Traducir")}</Boton>
            ) : null}
            {!puede && !mensaje.mio ? (
              <Text style={t.ayuda}>
                {tr("En este dispositivo Yagora aún no puede traducir sin enviar el mensaje a otra empresa. Puedes llevártelo a tu traductor.")}
              </Text>
            ) : null}
            <Boton variante="suave" icon={enWeb ? Copy : Share2} onPress={copiar}>
              {enWeb ? tr("Copiar mensaje") : tr("Abrir en otra app")}
            </Boton>
            {premium && puede ? (
              <OpcionCard
                titulo={tr("Traducir los mensajes automáticamente")}
                descripcion={tr("Se hace en este dispositivo: el texto no se envía a nadie. La primera vez con cada idioma hay que pulsar «Traducir».")}
                active={sola}
                onPress={() => onSola(!sola)}
              />
            ) : null}
            {!mensaje.mio ? (
              <Boton variante="texto" icon={Flag} onPress={onDenunciar}>{tr("Denunciar mensaje")}</Boton>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
