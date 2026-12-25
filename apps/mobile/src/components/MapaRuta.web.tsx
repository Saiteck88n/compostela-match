import "leaflet/dist/leaflet.css";
import {
  C,
  puntoMasCercano,
  puntosDeRuta,
  type PuntoRuta,
  tr,
} from "@compostela/core";
import L from "leaflet";
import { LocateFixed } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { capaFondo } from "@/lib/fondo-mapa";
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
}: {
  rutaId: string;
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

  const puntos = puntosDeRuta(rutaId);

  // Solo se redibuja si cambia la ruta o la etapa destacada.
  useEffect(() => {
    const puntos = puntosDeRuta(rutaId);
    if (!caja.current || puntos.length === 0) return;
    const m = L.map(caja.current, { scrollWheelZoom: false, attributionControl: true, zoomSnap: 0.25 });
    // El fondo llega aparte (puede tardar un poco); la ruta se ve desde el principio.
    let vivo = true;
    capaFondo(puntos).then((capa: L.Layer) => {
      if (vivo) capa.addTo(m); // las capas de teselas van siempre debajo de la ruta
    });
    const linea = L.polyline(
      puntos.map((p) => [p.lat, p.lon] as [number, number]),
      { color: C.sky, weight: 4, opacity: 0.85 },
    ).addTo(m);
    for (const p of puntos) {
      const es = destacada != null && p.orden === destacada;
      L.circleMarker([p.lat, p.lon], {
        radius: es ? 7 : p.orden === 0 || p.orden === puntos.length - 1 ? 6 : 3.5,
        color: C.sky,
        weight: es ? 2 : 1.5,
        fillColor: es ? C.gold : C.blanco,
        fillOpacity: 1,
      })
        .bindTooltip(p.orden === 0 ? tr("Salida: {nombre}", { nombre: p.nombre }) : tr("Etapa {orden}: {nombre}", { orden: p.orden, nombre: p.nombre }))
        .addTo(m);
    }
    // Burbuja con el número de peregrinos a mitad de cada etapa con gente hoy.
    for (const [etapa, n] of recuentos ?? []) {
      const fin = puntos.find((p) => p.orden === etapa);
      const ini = puntos.find((p) => p.orden === etapa - 1) ?? fin;
      if (!fin || !ini) continue;
      const texto = n >= 50 ? "50+" : String(n);
      L.marker([(ini.lat + fin.lat) / 2, (ini.lon + fin.lon) / 2], {
        icon: L.divIcon({
          className: "",
          html: `<div style="width:max-content;min-width:30px;height:30px;padding:0 6px;box-sizing:border-box;border-radius:15px;background:${C.coral};color:${C.blanco};border:3px solid ${C.blanco};font:700 13px/24px Inter,system-ui,sans-serif;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.25)">${texto}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
        keyboard: false,
      })
        .bindTooltip(tr("Etapa {orden}: {n} peregrinos hoy", { orden: etapa, n: texto }))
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
  }, [rutaId, destacada, recuentos]);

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
          setAviso(tr("Ahora mismo no estás cerca de esta ruta."));
        }
      },
      () => setAviso(tr("No se ha podido saber dónde estás. Revisa el permiso de ubicación.")),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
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
        {cercana && onSugerirEtapa && cercana.orden > 0 ? (
          <Boton variante="oro" onPress={() => onSugerirEtapa(cercana.orden)}>
            {tr("Hoy estoy en la etapa {orden}", { orden: cercana.orden })}
          </Boton>
        ) : null}
      </View>
      {aviso ? <Text style={t.ayuda}>{aviso}</Text> : null}
      <Text style={[t.ayuda, { fontSize: 13 }]}>
        {tr("Tu ubicación solo se usa en este dispositivo para centrar el mapa: no se guarda ni se comparte.")}
      </Text>
    </View>
  );
}
