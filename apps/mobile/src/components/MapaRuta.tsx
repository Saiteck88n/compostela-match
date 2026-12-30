import { C, enlaceGoogleMaps, puntoMasCercano, puntosDeRuta, puntosDesde, tr, type Modo, type PuntoRuta } from "@compostela/core";
import Constants from "expo-constants";
import * as Location from "expo-location";
import { LocateFixed, Map as IconoMapa } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { F, t } from "@/lib/estilo";
import { htmlMapa } from "@/lib/mapa-html";
import { pedirPermisoUbicacion } from "@/lib/sello-automatico";
import { ATRIBUCION_TESELAS, TESELAS } from "@/lib/teselas";
import { Boton } from "./ui";

/** OpenStreetMap pide saber qué web o app descarga su mapa: nos presentamos con nuestro dominio. */
const ORIGEN = "https://yagora.app";
/** Hasta esta distancia de la ruta se centra el mapa en ti y se sugiere la etapa. */
const CERCA_KM = 30;

/** La última posición conocida si es reciente; si no, una nueva (15 s como mucho). */
async function posicionActual() {
  const ultima = await Location.getLastKnownPositionAsync({ maxAge: 30000 });
  if (ultima) return ultima;
  let reloj: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, falla) => {
        reloj = setTimeout(() => falla(new Error("sin posición")), 15000);
      }),
    ]);
  } finally {
    clearTimeout(reloj);
  }
}

/**
 * Mapa del recorrido en la app nativa (en la web se usa MapaRuta.web.tsx).
 * Se pinta en un WebView con una página propia. La posición la lee la app, no
 * la página, y solo al pulsar «Dónde estoy»: no se guarda ni se envía. Si
 * estás lejos de la ruta, el mapa no se mueve, para no pedir el fondo de tu zona.
 */
export function MapaRuta({
  rutaId,
  destacada,
  alto = 320,
  onSugerirEtapa,
  recuentos,
  desde = 1,
  modo = "pie",
}: {
  rutaId: string;
  /** Etapa de salida: el mapa empieza ahí y numera desde ahí. */
  desde?: number;
  /** En bici no se numeran las etapas (cada día junta varias). */
  modo?: Modo;
  /** Etapa a resaltar (la de hoy o la de salida). */
  destacada?: number | null;
  /** Alto del mapa en píxeles (320 por defecto). */
  alto?: number;
  /** Si se pasa, al localizarte se ofrece marcar la etapa más cercana. */
  onSugerirEtapa?: (orden: number) => void;
  /** Peregrinos hoy por etapa (solo etapas con 3 o más): se pintan como burbujas. */
  recuentos?: Map<number, number>;
}) {
  const web = useRef<WebView<object> | null>(null);
  const [aviso, setAviso] = useState("");
  const [cercana, setCercana] = useState<PuntoRuta | null>(null);
  /** Cambia si el sistema cierra la página por falta de memoria, para volver a crearla. */
  const [vez, setVez] = useState(0);

  const puntos = puntosDesde(puntosDeRuta(rutaId), desde);
  const source = useMemo(
    () => ({
      html: htmlMapa({
        puntos: puntosDesde(puntosDeRuta(rutaId), desde),
        desde,
        modo,
        destacada: destacada ?? null,
        recuentos: [...(recuentos ?? [])],
        teselas: TESELAS,
        atribucion: ATRIBUCION_TESELAS,
      }),
      baseUrl: `${ORIGEN}/`,
    }),
    [rutaId, destacada, recuentos, desde, modo],
  );
  if (puntos.length < 2) return null;

  async function localizar() {
    setAviso(tr("Buscando dónde estás…"));
    setCercana(null);
    try {
      if (!(await pedirPermisoUbicacion())) {
        setAviso(tr("Permite la ubicación para esta app en los Ajustes del móvil y vuelve a intentarlo."));
        return;
      }
      const { latitude: lat, longitude: lon } = (await posicionActual()).coords;
      const c = puntoMasCercano(puntos, lat, lon);
      if (!c || c.km >= CERCA_KM) {
        setAviso(c ? tr("Estás a unos {km} km de la ruta. El mapa se centrará en ti cuando estés a menos de 30 km.", { km: Math.round(c.km) }) : "");
        return;
      }
      web.current?.injectJavaScript(`window.situar&&window.situar(${Number(lat)},${Number(lon)});true;`);
      setCercana(c.punto);
      setAviso(tr("Estás a unos {km} km de {nombre}.", { km: Math.round(c.km), nombre: c.punto.nombre }));
    } catch {
      setAviso(tr("No se ha podido saber dónde estás. Comprueba que la ubicación del dispositivo está encendida y vuelve a intentarlo."));
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <View
        accessibilityLabel={tr("Mapa del recorrido")}
        style={{ height: alto, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: C.line }}
      >
        <WebView
          key={vez}
          ref={web}
          source={source}
          originWhitelist={["https://*"]}
          applicationNameForUserAgent={`Yagora/${Constants.expoConfig?.version ?? "1"}`}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(r) => {
            if (r.url === "about:blank" || r.url === ORIGEN || r.url === `${ORIGEN}/`) return true;
            // Los créditos del mapa se abren en el navegador, no dentro del recuadro.
            if (r.url.startsWith("https://")) Linking.openURL(r.url).catch(() => {});
            return false;
          }}
          onRenderProcessGone={() => setVez((n) => n + 1)}
          onContentProcessDidTerminate={() => setVez((n) => n + 1)}
          // El dedo mueve el mapa y no la pantalla que lo contiene.
          nestedScrollEnabled
          scrollEnabled={false}
          overScrollMode="never"
          geolocationEnabled={false}
          domStorageEnabled={false}
          allowFileAccess={false}
          textZoom={100}
          style={{ backgroundColor: C.cardSoft }}
        />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <Boton variante="suave" icon={LocateFixed} onPress={localizar}>
          {tr("Dónde estoy")}
        </Boton>
        {cercana && onSugerirEtapa && cercana.orden >= desde ? (
          <Boton variante="oro" onPress={() => onSugerirEtapa(cercana.orden)}>
            {modo === "bici" ? tr("Hoy llego a {pueblo}", { pueblo: cercana.nombre }) : tr("Hoy estoy en la etapa {orden}", { orden: cercana.orden - desde + 1 })}
          </Boton>
        ) : null}
        <Boton
          variante="suave"
          icon={IconoMapa}
          onPress={() => Linking.openURL(enlaceGoogleMaps(puntos[0], puntos[puntos.length - 1])).catch(() => {})}
        >
          {tr("Ver el recorrido en Google Maps")}
        </Boton>
      </View>
      {aviso ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 21, color: C.text }}>{aviso}</Text> : null}
      <Text style={[t.ayuda, { fontSize: 13 }]}>
        {tr("Tu ubicación solo se usa en este dispositivo para centrar el mapa: no se guarda ni se comparte.")}
      </Text>
    </View>
  );
}
