import { MOTIVOS_DENUNCIA, estadoDenuncia, localeApp, tr } from "@compostela/core";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { misDenuncias, type MiDenuncia } from "@/lib/medidas-remoto";
import { supabase } from "@/lib/supabase";

/** Cómo van las denuncias que has puesto, sin decir nada de la otra persona. */
export function MisDenuncias() {
  const sb = supabase;
  const [lista, setLista] = useState<MiDenuncia[]>([]);
  useEffect(() => {
    if (!sb) return;
    let vivo = true;
    misDenuncias(sb).then((l) => vivo && setLista(l)).catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb]);
  if (lista.length === 0) return null;
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <Text style={t.etiqueta}>{tr("TUS DENUNCIAS")}</Text>
      {lista.map((d) => (
        <View key={d.id}>
          <Text style={t.cuerpo}>
            {MOTIVOS_DENUNCIA.find((m) => m.k === d.motivo)?.l ?? d.motivo}
            {` · ${new Date(d.creado_en).toLocaleDateString(localeApp(), { day: "numeric", month: "short" })}`}
          </Text>
          <Text style={t.ayuda}>{estadoDenuncia(d.estado)}</Text>
        </View>
      ))}
    </View>
  );
}
