import { C, URL_APP, mostrarResumenCamino, textoCompartirCamino, tr, type ResumenCamino } from "@compostela/core";
import { router } from "expo-router";
import { Award, EyeOff, MessageCircle, Share2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Platform, Share, Text, View } from "react-native";
import { misConexiones } from "@/lib/descubrir-remoto";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { Boton, s } from "./ui";

const COMPOSTELA = "https://oficinadelperegrino.com/peregrinacion/la-compostela/";

/**
 * Al sellar la última etapa (o al acabar el viaje): celebración, resumen y
 * cierre. Las conexiones solo se cuentan; no se enseña a nadie.
 */
export function LlegadaSantiago({ resumen, ruta }: { resumen: ResumenCamino; ruta: string }) {
  const { perfil, actualizar } = usePerfilSeguro();
  const [personas, setPersonas] = useState<number | null>(null);
  const mostrar = mostrarResumenCamino(resumen);

  useEffect(() => {
    if (!supabase || !mostrar) return;
    let vivo = true;
    misConexiones(supabase)
      .then((cs) => vivo && setPersonas(cs.length))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [mostrar]);

  if (!mostrar) return null;

  async function compartir() {
    const texto = textoCompartirCamino(resumen, ruta);
    try {
      if (Platform.OS === "web") {
        const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
        if (nav.share) {
          await nav.share({ title: "Compostela Match", text: texto, url: URL_APP });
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

  function ocultarme() {
    confirmar({
      titulo: tr("¿Dejar de aparecer en Descubre?"),
      texto: tr("Tus conexiones y tus chats siguen igual. Puedes volver a aparecer cuando quieras desde tu perfil."),
      boton: tr("Dejar de aparecer"),
      alAceptar: () => actualizar((p) => ({ ...p, visible: false })),
    });
  }

  const cifras: [string, string][] = [
    [String(resumen.selladas), tr("etapas")],
    [String(resumen.km), "km"],
    [String(resumen.dias), tr("días")],
    ...(personas !== null && personas > 0 ? ([[String(personas), tr("personas")]] as [string, string][]) : []),
  ];

  return (
    <View style={[s.tarjeta, { gap: 12, backgroundColor: C.sky, borderColor: C.sky }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Award size={28} color={C.gold} />
        <Text style={{ fontFamily: F.display, fontSize: 21, color: "#fff", flex: 1 }}>
          {resumen.completo ? tr("¡Has llegado a {lugar}!", { lugar: resumen.llegada }) : tr("Tu Camino")}
        </Text>
      </View>
      <Text style={{ fontFamily: F.body, fontSize: 14, color: C.skySoft }}>
        {resumen.completo
          ? tr("Ultreia et suseia. Gracias por caminar con nosotros: esto es lo que has recorrido.")
          : tr("Tu viaje ha terminado. Esto es lo que has recorrido.")}
      </Text>
      <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
        {cifras.map(([n, etiqueta]) => (
          <View key={etiqueta} style={{ alignItems: "center" }}>
            <Text style={{ fontFamily: F.display, fontSize: 24, color: C.gold }}>{n}</Text>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.skySoft }}>{etiqueta}</Text>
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
      {personas !== null && personas > 0 && (
        <Boton variante="suave" icon={MessageCircle} onPress={() => router.push("/chats")}>
          {tr("Despídete de tu gente")}
        </Boton>
      )}
      {perfil.visible && (
        <Boton variante="texto" icon={EyeOff} onPress={ocultarme} style={{ alignSelf: "center" }}>
          {tr("Dejar de aparecer en Descubre")}
        </Boton>
      )}
      <Text style={[t.ayuda, { color: C.skySoft, fontSize: 12 }]}>
        {tr("La Compostela la da la Oficina del Peregrino con tu credencial de papel sellada; la de la app es tu recuerdo.")}
      </Text>
    </View>
  );
}
