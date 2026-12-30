import "leaflet/dist/leaflet.css";
import {
  C,
  puntoMasCercano,
  puntosDeRuta,
  puntosDesde,
  rotuloPunto,
  type Modo,
  type PuntoRuta,
  tr,
} from "@compostela/core";
import L from "leaflet";
import { LocateFixed } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { F, t } from "@/lib/estilo";
import { capaFondo } from "@/lib/fondo-mapa";
import { CSS_PEREGRINOS, SVG_PEREGRINO, TAMANO_PEREGRINOS } from "@/lib/icono-peregrinos";
import { Boton } from "./ui";

/**
 * Mapa del recorrido. El fondo lo elige `capaFondo` (mapa propio en PMTiles o,
 * de reserva, OpenStreetMap). «Dónde estoy» usa
 * la ubicación del navegador solo aquí, para centrar el mapa y sugerir la
 * etapa: no se guarda ni se envía a ningún sitio.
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
  const caja = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<L.Map | null>(null);
  const yo = useRef<L.CircleMarker | null>(null);
  const [aviso, setAviso] = useState("");
  const [cercana, setCercana] = useState<PuntoRuta | null>(null);

  const puntos = puntosDesde(puntosDeRuta(rutaId), desde);

  // Solo se redibuja si cambia la ruta o la etapa destacada.
  useEffect(() => {
    const puntos = puntosDesde(puntosDeRuta(rutaId), desde);
    if (!caja.current || puntos.length === 0) return;
    const m = L.map(caja.current, { scrollWheelZoom: false, attributionControl: true, zoomSnap: 0.25 });
    // El fondo llega aparte (puede tardar un poco); la ruta se ve desde el principio.
    let vivo = true;
    capaFondo(puntos).then((capa: L.Layer) => {
      if (vivo) capa.addTo(m); // las capas de teselas van siempre debajo de la ruta
    });
    // La ruta va pintada de amarillo, con un borde azul para que se vea sobre el mapa.
    const recorrido = puntos.map((p) => [p.lat, p.lon] as [number, number]);
    const linea = L.polyline(recorrido, { color: C.trazoMapa, weight: 7 }).addTo(m);
    L.polyline(recorrido, { color: C.gold, weight: 4 }).addTo(m);
    for (const [i, p] of puntos.entries()) {
      const es = destacada != null && p.orden === destacada;
      L.circleMarker([p.lat, p.lon], {
        radius: es ? 7 : i === 0 || i === puntos.length - 1 ? 6 : 3.5,
        color: C.trazoMapa,
        weight: es ? 2 : 1.5,
        fillColor: es ? C.gold : C.blanco,
        fillOpacity: 1,
      })
        .bindTooltip(rotuloPunto(p, desde, modo))
        .addTo(m);
    }
    // Icono anónimo con el número de peregrinos a mitad de cada etapa con gente hoy.
    for (const [etapa, n] of recuentos ?? []) {
      const fin = puntos.find((p) => p.orden === etapa);
      const ini = puntos.find((p) => p.orden === etapa - 1) ?? fin;
      if (!fin || !ini || etapa < desde) continue;
      const texto = n >= 50 ? "50+" : String(n);
      L.marker([(ini.lat + fin.lat) / 2, (ini.lon + fin.lon) / 2], {
        icon: L.divIcon({
          className: "",
          html: `<div style="${CSS_PEREGRINOS}">${SVG_PEREGRINO}${texto}</div>`,
          iconSize: TAMANO_PEREGRINOS,
          iconAnchor: [TAMANO_PEREGRINOS[0] / 2, TAMANO_PEREGRINOS[1] / 2],
        }),
        keyboard: false,
      })
        .bindTooltip(tr("{etapa}: {n} peregrinos hoy", { etapa: `${ini.nombre} → ${fin.nombre}`, n: texto }))
        .addTo(m);
    }
    m.fitBounds(linea.getBounds(), { padding: [10, 10] });
    mapa.current = m;
    return () => {
      vivo = false;
      m.remove();
      mapa.current = null;
      yo.current = null;
    };
  }, [rutaId, destacada, recuentos, desde, modo]);

  function localizar() {
    if (!("geolocation" in navigator)) {
      setAviso(tr("Tu navegador no permite saber dónde estás."));
      return;
    }
    setAviso(tr("Buscando dónde estás…"));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        const c = puntoMasCercano(puntos, lat, lon);
        const m = mapa.current;
        yo.current?.remove();
        // Lejos de la ruta el mapa no se mueve, para no pedir el fondo de tu zona.
        if (m && c && c.km < 30) {
          yo.current = L.circleMarker([lat, lon], { radius: 8, color: C.onGold, weight: 3, fillColor: C.gold, fillOpacity: 1 })
            .bindTooltip(tr("Estás aquí"))
            .addTo(m);
          m.setView([lat, lon], 11);
        }
        if (c && c.km < 30) {
          setCercana(c.punto);
          setAviso(tr("Estás a unos {km} km de {nombre}.", { km: Math.round(c.km), nombre: c.punto.nombre }));
        } else {
          setCercana(null);
          setAviso(c ? tr("Estás a unos {km} km de la ruta. El mapa se centrará en ti cuando estés a menos de 30 km.", { km: Math.round(c.km) }) : "");
        }
      },
      (e) => {
        setCercana(null);
        setAviso(
          e.code === e.PERMISSION_DENIED
            ? tr("No se ha podido saber dónde estás. Revisa el permiso de ubicación.")
            : tr("No se ha podido saber dónde estás. Comprueba que la ubicación del dispositivo está encendida y vuelve a intentarlo."),
        );
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 0 },
    );
  }

  if (puntos.length === 0) return null;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: C.line }}>
        <div ref={caja} style={{ height: alto, width: "100%" }} role="region" aria-label={tr("Mapa del recorrido")} />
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
      </View>
      {aviso ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 21, color: C.text }}>{aviso}</Text> : null}
      <Text style={[t.ayuda, { fontSize: 13 }]}>
        {tr("Tu ubicación solo se usa en este dispositivo para centrar el mapa: no se guarda ni se comparte.")}
      </Text>
    </View>
  );
}
