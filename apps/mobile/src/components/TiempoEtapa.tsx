import { C, consejoTiempo, leerPrevision, textoTiempo, tr, urlPrevision, type ClaseTiempo, type TiempoDia } from "@compostela/core";
import { Cloud, CloudFog, CloudLightning, CloudRain, Snowflake, Sun, type LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { F } from "@/lib/estilo";

const ICONO: Record<ClaseTiempo, LucideIcon> = {
  sol: Sun,
  nubes: Cloud,
  niebla: CloudFog,
  lluvia: CloudRain,
  nieve: Snowflake,
  tormenta: CloudLightning,
};

/**
 * Previsión de hoy en el final de la etapa (MET Norway). Solo se mandan las
 * coordenadas de la localidad, nunca las tuyas. Si falla, no se muestra nada.
 */
export function TiempoEtapa({ lat, lon, lugar }: { lat: number; lon: number; lugar: string }) {
  const [tiempo, setTiempo] = useState<TiempoDia | null>(null);

  useEffect(() => {
    let vivo = true;
    const control = new AbortController();
    const espera = setTimeout(() => control.abort(), 8000);
    fetch(urlPrevision(lat, lon), { signal: control.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vivo && setTiempo(leerPrevision(j)))
      .catch(() => {})
      .finally(() => clearTimeout(espera));
    return () => {
      vivo = false;
      control.abort();
    };
  }, [lat, lon]);

  if (!tiempo) return null;
  const Icono = ICONO[tiempo.clase];
  const consejo = consejoTiempo(tiempo);
  return (
    <View style={{ backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 14, padding: 12, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Icono size={26} color={C.gold} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.blanco }}>
            {tr("{tiempo} en {lugar}", { tiempo: textoTiempo(tiempo.clase), lugar })}
          </Text>
          <Text style={{ fontFamily: F.body, fontSize: 13, color: C.sobreMarca }}>
            {tiempo.lluvia !== null
              ? tr("{max}° / {min}° · lluvia {lluvia} %", { max: tiempo.max, min: tiempo.min, lluvia: tiempo.lluvia })
              : tr("{max}° / {min}°", { max: tiempo.max, min: tiempo.min })}
          </Text>
        </View>
      </View>
      {consejo ? <Text style={{ fontFamily: F.bold, fontSize: 12.5, color: C.blanco }}>{consejo}</Text> : null}
      <Text style={{ fontFamily: F.body, fontSize: 12, color: C.sobreMarca }}>{tr("Previsión: MET Norway (met.no)")}</Text>
    </View>
  );
}
