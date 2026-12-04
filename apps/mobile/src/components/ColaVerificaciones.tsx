import { C, textoGesto, tr } from "@compostela/core";
import { BadgeCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { supabase } from "@/lib/supabase";
import {
  ErrorVerificacion,
  limpiarSelfies,
  resolverVerificacion,
  urlsParaRevisar,
  verificacionesPendientes,
  type VerificacionPendiente,
} from "@/lib/verificacion-remoto";
import { Boton, s } from "./ui";

/** Moderación: comparar selfie (con el gesto pedido) y foto de perfil. */
export function ColaVerificaciones() {
  const sb = supabase!;
  const [cola, setCola] = useState<VerificacionPendiente[]>([]);
  const [recarga, setRecarga] = useState(0);

  // Una vez al abrir: limpieza de selfies que ya no hacen falta.
  useEffect(() => {
    limpiarSelfies(sb).catch(() => {});
  }, [sb]);

  useEffect(() => {
    let vivo = true;
    verificacionesPendientes(sb)
      .then((c) => vivo && setCola(c))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, recarga]);

  if (cola.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <BadgeCheck color={C.sky} />
        <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text }}>
          {tr("Verificaciones ({n})", { n: cola.length })}
        </Text>
      </View>
      {cola.map((v) => (
        <Revision key={v.id} v={v} alTerminar={() => setRecarga((n) => n + 1)} />
      ))}
    </View>
  );
}

function Revision({ v, alTerminar }: { v: VerificacionPendiente; alTerminar: () => void }) {
  const sb = supabase!;
  const [urls, setUrls] = useState<{ selfie: string; foto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    urlsParaRevisar(sb, v).then((u) => vivo && setUrls(u));
    return () => {
      vivo = false;
    };
  }, [sb, v]);

  async function decidir(aprobar: boolean) {
    setOcupado(true);
    try {
      await resolverVerificacion(sb, v.id, aprobar);
      alTerminar();
    } catch (e) {
      avisar(tr("No se ha podido"), e instanceof ErrorVerificacion ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  const foto = (uri: string | undefined, etiqueta: string) => (
    <View style={{ flex: 1, gap: 4, alignItems: "center" }}>
      {uri ? (
        <Image source={{ uri }} accessibilityLabel={etiqueta} style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }} />
      ) : (
        <View style={{ width: "100%", aspectRatio: 1, borderRadius: 12, backgroundColor: C.cardSoft }} />
      )}
      <Text style={t.dim}>{etiqueta}</Text>
    </View>
  );

  return (
    <View style={[s.tarjeta, { gap: 10 }]}>
      <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }}>{v.usuario}</Text>
      <Text style={t.ayuda}>{tr("Gesto pedido: {gesto}", { gesto: textoGesto(v.gesto) })}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {foto(urls?.foto, tr("Foto de perfil"))}
        {foto(urls?.selfie, tr("Selfie"))}
      </View>
      <Text style={[t.ayuda, { fontSize: 12 }]}>
        {tr("Aprueba solo si es claramente la misma persona y hace el gesto pedido. El selfie se borra al decidir.")}
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Boton variante="oro" onPress={() => decidir(true)} disabled={ocupado} style={{ flex: 1 }}>
          {tr("Aprobar")}
        </Boton>
        <Boton variante="suave" onPress={() => decidir(false)} disabled={ocupado} style={{ flex: 1 }}>
          {tr("Rechazar")}
        </Boton>
      </View>
    </View>
  );
}
