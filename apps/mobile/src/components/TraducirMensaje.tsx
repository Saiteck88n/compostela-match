import { C, tr } from "@compostela/core";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { F } from "@/lib/estilo";
import { traducirMensaje, traductorDisponible } from "@/lib/traducir";

/**
 * «Traducir» debajo de un mensaje recibido (Pase del Camino). La traducción
 * se hace en este dispositivo y no se guarda en ningún sitio. `premium` lo
 * pasa la pantalla (con `usePlan`), para no preguntar el plan por mensaje.
 * Con `sola` se traduce sin pulsar nada, si el dispositivo ya tiene el idioma.
 */
export function TraducirMensaje({ texto, premium, sola }: { texto: string; premium: boolean; sola: boolean }) {
  const [estado, setEstado] = useState<"nada" | "traduciendo" | "hecho" | "error">("nada");
  const [traduccion, setTraduccion] = useState<string | null>(null);
  const [verOriginal, setVerOriginal] = useState(false);

  const automatica = premium && sola && traductorDisponible();
  useEffect(() => {
    if (!automatica) return;
    let vivo = true;
    traducirMensaje(texto, true)
      .then((x) => {
        if (!vivo || x === null) return;
        setTraduccion(x);
        setEstado("hecho");
      })
      // Sin traducción automática queda el botón de siempre.
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [automatica, texto]);

  if (!premium || !traductorDisponible()) return null;

  async function traducir() {
    if (estado === "hecho") {
      setVerOriginal((v) => !v);
      return;
    }
    setEstado("traduciendo");
    try {
      setTraduccion(await traducirMensaje(texto));
      setEstado("hecho");
      setVerOriginal(false);
    } catch {
      setEstado("error");
    }
  }

  const etiqueta =
    estado === "traduciendo"
      ? tr("Traduciendo…")
      : estado === "error"
        ? tr("No se ha podido traducir")
        : estado === "hecho"
          ? traduccion === null
            ? tr("Ya está en tu idioma")
            : verOriginal
              ? tr("Ver traducción")
              : tr("Ver original")
          : tr("Traducir");

  return (
    <View style={{ marginTop: 4, gap: 2 }}>
      {estado === "hecho" && traduccion !== null && !verOriginal && (
        <Text style={{ fontFamily: F.body, fontSize: 15, color: C.text, fontStyle: "italic" }}>{traduccion}</Text>
      )}
      <Pressable
        onPress={traducir}
        disabled={estado === "traduciendo" || (estado === "hecho" && traduccion === null)}
        accessibilityRole="button"
        hitSlop={8}
      >
        <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.skyDark }}>{etiqueta}</Text>
      </Pressable>
    </View>
  );
}
