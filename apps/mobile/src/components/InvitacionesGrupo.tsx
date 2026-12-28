import { C, formatFecha, rutaYSalida, textoPlazas, tr, type InvitacionRecibida } from "@compostela/core";
import { Text, View } from "react-native";
import { F, t } from "@/lib/estilo";
import { Boton, Etiqueta, Fila, s } from "./ui";

/** Grupos a los que te han invitado: solo entras si aceptas. */
export function InvitacionesGrupo({
  lista,
  ocupado,
  onResponder,
}: {
  lista: InvitacionRecibida[];
  ocupado: boolean;
  onResponder: (grupo: number, aceptar: boolean) => void;
}) {
  if (!lista.length) return null;
  return (
    <View style={{ gap: 12, marginBottom: 12 }}>
      {lista.map((g) => (
        <View key={g.id} style={[s.tarjeta, { gap: 8, borderRadius: 16, borderColor: C.sky }]}>
          <Text style={t.etiqueta}>{tr("{usuario} te invita a su grupo", { usuario: g.organiza })}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text, flex: 1 }}>{g.nombre}</Text>
            <Etiqueta>{textoPlazas(g.ocupadas, g.plazas)}</Etiqueta>
          </View>
          <Text style={t.dim}>
            {rutaYSalida(g.ruta_id, g.etapa_inicio)}
            {g.semana_inicio ? ` · ${tr("Semana del {formatFecha}", { formatFecha: formatFecha(g.semana_inicio) })}` : ""}
          </Text>
          {g.descripcion ? <Text style={[t.cuerpo, { fontSize: 13 }]}>{g.descripcion}</Text> : null}
          <Fila>
            <Boton variante="oro" disabled={ocupado} onPress={() => onResponder(g.id, true)}>
              {tr("Unirme")}
            </Boton>
            <Boton variante="texto" disabled={ocupado} onPress={() => onResponder(g.id, false)}>
              {tr("No, gracias")}
            </Boton>
          </Fila>
        </View>
      ))}
    </View>
  );
}
