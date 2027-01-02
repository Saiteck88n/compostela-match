import {
  C,
  URL_APP,
  familiaDelCamino,
  mostrarResumenCamino,
  textoCompartirCamino,
  tr,
  type Familiar,
  type ResumenCamino,
} from "@compostela/core";
import { router } from "expo-router";
import { Award, Heart, MessageCircle, Share2, Undo2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Platform, Pressable, Share, Text, View } from "react-native";
import { compartirTexto } from "@/lib/compartir";
import { misConexiones } from "@/lib/descubrir-remoto";
import { misGrupos } from "@/lib/grupos-remoto";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { Boton, s } from "./ui";

const COMPOSTELA = "https://oficinadelperegrino.com/peregrinacion/la-compostela/";

/**
 * Al sellar la última etapa (o al acabar el viaje): celebración, resumen y
 * cierre. «Tu familia del Camino» (conexiones y gente de tus grupos) solo la
 * ves tú; lo que se comparte nunca lleva nombres.
 */
export function LlegadaSantiago({
  resumen,
  ruta,
  alCorregir,
}: {
  resumen: ResumenCamino;
  ruta: string;
  /** Quita el sello de la última etapa, por si se marcó sin querer. */
  alCorregir?: () => void;
}) {
  const { sesion } = usePerfilSeguro();
  const yo = sesion?.user.id ?? "";
  const [familia, setFamilia] = useState<Familiar[] | null>(null);
  const personas = familia?.length ?? null;
  const mostrar = mostrarResumenCamino(resumen);

  useEffect(() => {
    if (!supabase || !mostrar) return;
    let vivo = true;
    const sb = supabase;
    Promise.all([misConexiones(sb), misGrupos(sb).catch(() => [])])
      .then(([cs, gs]) => vivo && setFamilia(familiaDelCamino(yo, cs, gs)))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [mostrar, yo]);

  if (!mostrar) return null;

  async function compartir() {
    const texto = textoCompartirCamino(resumen, ruta);
    try {
      if (Platform.OS === "web") {
        const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
        if (nav.share) {
          await nav.share({ title: "Yagora", text: texto, url: URL_APP });
          return;
        }
        await navigator.clipboard.writeText(`${texto} ${URL_APP}`);
        avisar(tr("Texto copiado"), tr("Pégalo en WhatsApp o donde quieras."));
        return;
      }
      await Share.share({ message: `${texto} ${URL_APP}` });
    } catch {
      // Cancelado: no pasa nada.
    }
  }

  function corregir() {
    confirmar({
      titulo: tr("¿Aún no has llegado?"),
      texto: tr("Se quita el sello de la última etapa y tu Camino sigue en marcha. Los demás sellos se quedan."),
      boton: tr("Quitar el sello"),
      alAceptar: () => alCorregir?.(),
    });
  }

  const cifras: [string, string][] = [
    [String(resumen.selladas), tr("etapas")],
    [String(resumen.km), "km"],
    [String(resumen.dias), tr("días")],
    ...(personas !== null && personas > 0 ? ([[String(personas), tr("personas")]] as [string, string][]) : []),
  ];

  return (
    <View style={[s.tarjeta, { gap: 12, backgroundColor: C.marca, borderColor: C.gold }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Award size={28} color={C.goldDark} />
        <Text style={{ fontFamily: F.display, fontSize: 21, color: C.enMarca, flex: 1 }}>
          {resumen.completo ? tr("¡Has llegado a {lugar}!", { lugar: resumen.llegada }) : tr("Tu Camino")}
        </Text>
      </View>
      <Text style={{ fontFamily: F.body, fontSize: 14, color: C.sobreMarca }}>
        {resumen.completo
          ? tr("Ultreia et suseia. Gracias por caminar con nosotros: esto es lo que has recorrido.")
          : tr("Tu viaje ha terminado. Esto es lo que has recorrido.")}
      </Text>
      <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
        {cifras.map(([n, etiqueta]) => (
          <View key={etiqueta} style={{ alignItems: "center" }}>
            <Text style={{ fontFamily: F.display, fontSize: 24, color: C.goldDark }}>{n}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.sobreMarca }}>{etiqueta}</Text>
          </View>
        ))}
      </View>
      <Boton variante="oro" icon={Share2} onPress={compartir}>
        {tr("Compartir mi Camino")}
      </Boton>
      {resumen.completo && (
        <Boton variante="suave" icon={Award} onPress={() => Linking.openURL(COMPOSTELA).catch(() => {})}>
          {tr("Cómo pedir la Compostela")}
        </Boton>
      )}
      {familia && familia.length > 0 && (
        <View style={{ gap: 8, marginTop: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Heart size={18} color={C.goldDark} />
            <Text style={{ fontFamily: F.display, fontSize: 18, color: C.enMarca }}>{tr("Tu familia del Camino")}</Text>
          </View>
          <Text style={{ fontFamily: F.body, fontSize: 13, color: C.sobreMarca }}>
            {tr("Las personas con las que conectaste o compartiste grupo. Solo lo ves tú.")}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {familia.map((f) => (
              <Pressable
                key={f.id}
                accessibilityRole="button"
                accessibilityLabel={f.conexion ? tr("Escribir a {usuario}", { usuario: f.usuario }) : f.usuario}
                disabled={!f.conexion}
                onPress={() => router.push({ pathname: "/chat/[id]", params: { id: f.id } })}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: f.conexion ? C.gold : C.card,
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                }}
              >
                {f.conexion && <MessageCircle size={14} color={C.onGold} />}
                <Text style={{ fontFamily: F.heavy, fontSize: 13, color: f.conexion ? C.onGold : C.enMarca }}>{f.usuario}</Text>
              </Pressable>
            ))}
          </View>
          <Boton variante="suave" icon={MessageCircle} onPress={() => router.push("/chats")}>
            {tr("Despídete de tu gente")}
          </Boton>
        </View>
      )}
      <Boton
        variante="textoClaro"
        icon={Share2}
        style={{ alignSelf: "center" }}
        onPress={() =>
          compartirTexto(
            tr("Hice el Camino con gente que conocí en Yagora. Si vas a hacerlo, encuentra con quién caminar aquí:"),
          )
        }
      >
        {tr("Recomienda Yagora a otros peregrinos")}
      </Boton>
      {resumen.completo && alCorregir && (
        <Boton variante="textoClaro" icon={Undo2} onPress={corregir} style={{ alignSelf: "center" }}>
          {tr("Aún no he llegado")}
        </Boton>
      )}
      <Text style={[t.ayuda, { color: C.sobreMarca, fontSize: 12 }]}>
        {tr("La Compostela la da la Oficina del Peregrino con tu credencial de papel sellada; la de la app es tu recuerdo.")}
      </Text>
    </View>
  );
}
