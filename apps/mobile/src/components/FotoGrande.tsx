import { C } from "@compostela/core";
import type { ReactNode } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { F } from "@/lib/estilo";

const ALTO = 300;

/**
 * Foto a todo el ancho de la tarjeta, con el nombre encima. Sin foto, un fondo
 * de color con la inicial o un icono: nunca una cara de relleno.
 */
export function FotoGrande({
  uri,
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
  return (
    <View style={{ height: alto, backgroundColor: color ?? C.marca, justifyContent: "flex-end" }}>
      {uri ? (
        <Image source={{ uri }} accessibilityLabel={etiqueta} resizeMode="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingBottom: 56 }]}>
          {typeof relleno === "string" ? (
            <Text style={{ fontFamily: F.display, fontSize: 96, color: color ? C.blanco : C.enMarca }}>{relleno}</Text>
          ) : (
            relleno
          )}
        </View>
      )}
      {/* Banda oscura: el nombre se lee sobre cualquier foto. */}
      <View style={{ backgroundColor: "rgba(20, 18, 15, 0.62)", paddingHorizontal: 18, paddingVertical: 12, gap: 3 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text numberOfLines={1} style={{ fontFamily: F.display, fontSize: 26, color: C.blanco, flexShrink: 1 }}>
            {titulo}
          </Text>
          {marca}
        </View>
        {children}
      </View>
      {esquina ? <View style={{ position: "absolute", top: 10, right: 10 }}>{esquina}</View> : null}
    </View>
  );
}
