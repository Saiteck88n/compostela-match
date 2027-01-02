import { C, tr, trozosMensaje, type EnlaceMensaje } from "@compostela/core";
import { ExternalLink } from "lucide-react-native";
import { Linking, Modal, Platform, Pressable, Text, View } from "react-native";
import { sePuedeUsar } from "@/lib/bloqueo";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { Boton } from "./ui";

function abrir(url: string) {
  if (Platform.OS !== "web" && !sePuedeUsar()) return;
  Linking.openURL(url).catch(() => avisar(tr("No se ha podido abrir el enlace"), url));
}

/** El primer enlace de un mensaje, para ofrecerlo también a los lectores de pantalla. */
export function primerEnlace(texto: string): EnlaceMensaje | undefined {
  return trozosMensaje(texto).find((x) => x.enlace)?.enlace;
}

/** Los de Yagora se abren sin más; los demás pasan antes por el aviso. */
export function pulsarEnlace(enlace: EnlaceMensaje, pedir: (e: EnlaceMensaje) => void) {
  if (enlace.propio) abrir(enlace.url);
  else pedir(enlace);
}

/** El texto de un mensaje, con los enlaces subrayados y pulsables. */
export function TextoMensaje({
  texto,
  mio,
  conMenu,
  onEnlace,
  onMantener,
}: {
  texto: string;
  mio: boolean;
  /** El menú del mensaje está abierto: en el navegador, soltar tras dejar pulsado también cuenta como toque. */
  conMenu: boolean;
  onEnlace: (e: EnlaceMensaje) => void;
  /** Dejar pulsado un enlace abre el mismo menú que el resto del mensaje. */
  onMantener: () => void;
}) {
  return (
    <Text style={{ fontFamily: F.body, fontSize: 15, color: mio ? C.enMarca : C.text }}>
      {trozosMensaje(texto).map(({ texto: x, enlace }, i) =>
        enlace ? (
          <Text
            key={i}
            accessibilityRole="link"
            onPress={() => {
              if (!conMenu) pulsarEnlace(enlace, onEnlace);
            }}
            onLongPress={onMantener}
            style={{ textDecorationLine: "underline", color: mio ? C.enMarca : C.skyDark }}
          >
            {x}
          </Text>
        ) : (
          x
        ),
      )}
    </Text>
  );
}

/** Antes de salir de Yagora: a qué web se va y que no es nuestra. */
export function AvisoEnlace({ enlace, onCerrar }: { enlace: EnlaceMensaje | null; onCerrar: () => void }) {
  if (!enlace) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <View style={{ flex: 1, justifyContent: "center", padding: 20 }}>
        <Pressable
          onPress={onCerrar}
          accessibilityRole="button"
          accessibilityLabel={tr("Cerrar")}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(10, 20, 30, 0.55)" }}
        />
        <View style={{ backgroundColor: C.bg, borderRadius: 22, padding: 20, gap: 12, width: "100%", maxWidth: 440, alignSelf: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <ExternalLink size={20} color={C.goldDark} />
            <Text accessibilityRole="header" style={[t.titulo, { flex: 1 }]}>{tr("Enlace externo")}</Text>
          </View>
          <Text style={t.cuerpo}>{tr("Vas a salir de Yagora para abrir esta web:")}</Text>
          <View style={{ backgroundColor: C.cardSoft, borderRadius: 14, padding: 12, gap: 4 }}>
            <Text style={{ fontFamily: F.heavy, fontSize: 17, color: C.text }}>{enlace.dominio}</Text>
            <Text numberOfLines={3} style={t.ayuda}>{enlace.url}</Text>
          </View>
          <Text style={t.ayuda}>
            {tr("No es de Yagora y no la hemos revisado. Si no te fías, no la abras ni escribas en ella contraseñas o datos de pago.")}
          </Text>
          <Boton
            variante="oro"
            icon={ExternalLink}
            onPress={() => {
              onCerrar();
              abrir(enlace.url);
            }}
          >
            {tr("Abrir enlace")}
          </Boton>
          <Boton variante="texto" onPress={onCerrar}>{tr("Cancelar")}</Boton>
        </View>
      </View>
    </Modal>
  );
}
