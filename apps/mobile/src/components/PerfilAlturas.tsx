import { C, alturaEn, escalaAlturas, formatNum, perfilAlturas, tr, type PuntoAltura, type Stage } from "@compostela/core";
import { ChevronDown, Mountain } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { F, t } from "@/lib/estilo";

const ALTO = 96;
const MARGEN = 6;
const metros = (n: number) => `${formatNum(n, 0)} m`;

/** Dibujo del perfil. Al tocarlo dice la altura de ese kilómetro. */
export function PerfilAlturas({ etapas }: { etapas: Stage[] }) {
  const p = useMemo(() => perfilAlturas(etapas), [etapas]);
  const [ancho, setAncho] = useState(0);
  const [km, setKm] = useState<number | null>(null);
  if (!p) return <Text style={t.ayuda}>{tr("Perfil en preparación: no lo hemos podido medir con garantías.")}</Text>;

  const { desde, hasta } = escalaAlturas(p);
  const x = (q: PuntoAltura) => (q.km / p.km) * ancho;
  const y = (q: PuntoAltura) => ALTO - MARGEN - ((q.alt - desde) / (hasta - desde)) * (ALTO - MARGEN * 2);
  const linea = (trozo: PuntoAltura[]) => trozo.map((q, i) => `${i ? "L" : "M"}${x(q).toFixed(1)} ${y(q).toFixed(1)}`).join("");
  const punto = km === null ? null : alturaEn(p, km);
  const tocar = (px: number) => ancho > 0 && setKm(Math.max(0, Math.min(p.km, (px / ancho) * p.km)));

  const resumen =
    p.sube === null || p.baja === null
      ? tr("Punto más alto: {max}. Falta medir alguna etapa.", { max: metros(p.max) })
      : tr("Subes {sube}, bajas {baja}. Punto más alto: {max}.", { sube: metros(p.sube), baja: metros(p.baja), max: metros(p.max) });

  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: F.bold, fontSize: 13.5, color: C.text }}>{resumen}</Text>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${tr("Perfil de alturas")}. ${resumen}`}
        onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => tocar(e.nativeEvent.locationX)}
        onResponderMove={(e) => tocar(e.nativeEvent.locationX)}
        style={{ height: ALTO }}
      >
        {ancho > 0 && (
          <View pointerEvents="none">
            <Svg width={ancho} height={ALTO}>
              {p.trozos.map((trozo) => (
                <Path key={trozo[0].km} d={`${linea(trozo)}L${x(trozo[trozo.length - 1])} ${ALTO}L${x(trozo[0])} ${ALTO}Z`} fill={C.skySoft} />
              ))}
              {p.trozos.map((trozo) => (
                <Path key={trozo[0].km} d={linea(trozo)} stroke={C.sky} strokeWidth={2} strokeLinejoin="round" fill="none" />
              ))}
              <Line x1={0} x2={ancho} y1={ALTO - 0.5} y2={ALTO - 0.5} stroke={C.line} strokeWidth={1} />
              {punto && (
                <>
                  <Line x1={x(punto)} x2={x(punto)} y1={0} y2={ALTO} stroke={C.textDim} strokeWidth={1} />
                  <Circle cx={x(punto)} cy={y(punto)} r={5} fill={C.sky} stroke={C.card} strokeWidth={2} />
                </>
              )}
            </Svg>
          </View>
        )}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={[t.ayuda, { fontSize: 12 }]}>0 km</Text>
        <Text style={[t.ayuda, { fontSize: 12, color: punto ? C.text : C.textDim }]} accessibilityLiveRegion="polite">
          {punto ? `km ${formatNum(punto.km)} · ${metros(punto.alt)}` : tr("Toca para ver la altura")}
        </Text>
        <Text style={[t.ayuda, { fontSize: 12 }]}>{formatNum(p.km)} km</Text>
      </View>
      <Text
        accessibilityRole="link"
        onPress={() => Linking.openURL("https://www.openstreetmap.org/copyright").catch(() => {})}
        style={[t.ayuda, { fontSize: 11.5, textDecorationLine: "underline" }]}
      >
        {tr("Aproximado. © OpenStreetMap (ODbL). Alturas: Mapzen, USGS y Copernicus, financiado por la UE")}
      </Text>
    </View>
  );
}

/** Botón que abre el perfil. */
export function PerfilPlegable({ etapas, titulo }: { etapas: Stage[]; titulo: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View>
      <Pressable
        onPress={() => setAbierto((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 }}
      >
        <Mountain size={14} color={C.sky} />
        <Text style={{ fontFamily: F.heavy, fontSize: 12.5, color: C.sky, flexShrink: 1 }}>{titulo}</Text>
        <ChevronDown size={14} color={C.sky} style={{ transform: [{ rotate: abierto ? "180deg" : "0deg" }] }} />
      </Pressable>
      {abierto && <PerfilAlturas etapas={etapas} />}
    </View>
  );
}
