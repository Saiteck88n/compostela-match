import { C, tr } from "@compostela/core";
import { useState, type ReactNode } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { F } from "@/lib/estilo";

const ALTO = 300;

/**
 * Foto a todo el ancho de la tarjeta, con el nombre encima. Sin foto, un fondo
 * de color con la inicial o un icono: nunca una cara de relleno.
 */
export function FotoGrande({
  uri,
  mas = [],
  etiqueta,
  color,
  relleno,
  titulo,
  marca,
  esquina,
  children,
  alto = ALTO,
}: {
  uri?: string;
  /** Más fotos: se pasan tocando los lados. Usa `key` por persona para volver a la primera. */
  mas?: string[];
  etiqueta: string;
  /** Fondo con la inicial en blanco (tiene que ser oscuro). Sin él, el de marca. */
  color?: string;
  /** Inicial (texto) o icono para cuando no hay foto. */
  relleno: string | ReactNode;
  titulo: string;
  /** Junto al nombre: el sello de verificado. */
  marca?: ReactNode;
  /** Arriba a la derecha: el menú. */
  esquina?: ReactNode;
  /** Debajo del nombre, sobre la foto. */
  children?: ReactNode;
  alto?: number;
}) {
  const [vista, setVista] = useState(0);
  const todas = uri ? [uri, ...mas] : [];
  const n = Math.min(vista, Math.max(0, todas.length - 1));
  return (
    <View style={{ height: alto, backgroundColor: color ?? C.marca, justifyContent: "flex-end" }}>
      {uri ? (
        <Image source={{ uri: todas[n] }} accessibilityLabel={todas.length > 1 ? tr("{etiqueta}, {n} de {total}", { etiqueta, n: n + 1, total: todas.length }) : etiqueta} resizeMode="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingBottom: 56 }]}>
          {typeof relleno === "string" ? (
            <Text style={{ fontFamily: F.display, fontSize: 96, color: color ? C.blanco : C.enMarca }}>{relleno}</Text>
          ) : (
            relleno
          )}
        </View>
      )}
      {todas.length > 1 && (
        <>
          <View style={[StyleSheet.absoluteFill, { flexDirection: "row" }]}>
            <Pressable style={{ flex: 1 }} onPress={() => setVista(Math.max(0, n - 1))} disabled={n === 0} accessibilityRole="button" accessibilityLabel={tr("Foto anterior")} />
            <Pressable style={{ flex: 1 }} onPress={() => setVista((n + 1) % todas.length)} accessibilityRole="button" accessibilityLabel={tr("Foto siguiente")} />
          </View>
          <View pointerEvents="none" style={{ position: "absolute", top: 8, left: 14, right: 66, flexDirection: "row", gap: 5 }}>
            {todas.map((f, i) => (
              <View key={f} style={{ flex: 1, height: 5, borderRadius: 3, borderWidth: 1, borderColor: "rgba(20, 18, 15, 0.5)", backgroundColor: i === n ? C.blanco : "rgba(255, 255, 255, 0.45)" }} />
            ))}
          </View>
        </>
      )}
      {/* Banda oscura: el nombre se lee sobre cualquier foto. */}
      <View pointerEvents="none" style={{ backgroundColor: "rgba(20, 18, 15, 0.62)", paddingHorizontal: 18, paddingVertical: 12, gap: 3 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text numberOfLines={1} style={{ fontFamily: F.display, fontSize: 26, color: C.blanco, flexShrink: 1 }}>
            {titulo}
          </Text>
          {/* Solo se verifica la foto principal: en las demás no sale el sello. */}
          {n === 0 ? marca : null}
        </View>
        {children}
      </View>
      {esquina ? <View style={{ position: "absolute", top: 10, right: 10 }}>{esquina}</View> : null}
    </View>
  );
}
