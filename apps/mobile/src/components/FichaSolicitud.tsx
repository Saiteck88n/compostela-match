import {
  ALOJAMIENTOS,
  C,
  IDIOMA_LABEL,
  MADRUGARES,
  PARADAS_LABEL,
  RITMO_LABEL,
  SOCIABILIDADES,
  formatFecha,
  localeApp,
  rutaYSalida,
  tr,
  type MiGrupo,
  type SolicitudGrupo,
} from "@compostela/core";
import { BadgeCheck } from "lucide-react-native";
import { Image, Text, View } from "react-native";
import { F, t } from "@/lib/estilo";
import { Boton, Etiqueta, Fila, s } from "./ui";

const mes = (iso: string) =>
  new Intl.DateTimeFormat(localeApp(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Text style={[t.dim, { width: 104 }]}>{nombre}</Text>
      <Text style={[t.cuerpo, { fontSize: 14, flex: 1 }]}>{valor}</Text>
    </View>
  );
}

/** Quién pide plaza, con lo que hace falta para decidir (sin edad ni fecha exactas). */
export function FichaSolicitud({
  x,
  grupo,
  foto,
  ocupado,
  onResponder,
}: {
  x: SolicitudGrupo;
  grupo: MiGrupo | null;
  foto?: string;
  ocupado: boolean;
  onResponder: (aceptar: boolean) => void;
}) {
  return (
    <View style={[s.tarjeta, { gap: 10 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {foto ? (
          <Image
            source={{ uri: foto }}
            accessibilityLabel={tr("Foto de {usuario}", { usuario: x.usuario })}
            style={{ width: 84, height: 84, borderRadius: 42 }}
          />
        ) : (
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.skySoft, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: F.display, fontSize: 30, color: C.skyDark }}>{x.usuario[0]?.toUpperCase()}</Text>
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text }}>
            {x.usuario} · {x.edad_tramo}
          </Text>
          {x.verificado ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <BadgeCheck size={16} color={C.sky} />
              <Text style={[t.ayuda, { color: C.skyDark }]}>{tr("Perfil verificado")}</Text>
            </View>
          ) : x.verificado === false ? (
            <Text style={t.ayuda}>{tr("Sin verificar")}</Text>
          ) : null}
          {x.en_yagora_desde ? <Text style={t.ayuda}>{tr("En Yagora desde {mes}", { mes: mes(x.en_yagora_desde) })}</Text> : null}
        </View>
      </View>

      {x.presentacion ? (
        <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 10 }}>
          <Text style={[t.cuerpo, { fontSize: 14 }]}>{`«${x.presentacion}»`}</Text>
        </View>
      ) : null}
      {x.descripcion ? <Text style={[t.cuerpo, { fontSize: 14 }]}>{x.descripcion}</Text> : null}

      <Fila>
        {grupo && x.ruta_id && x.ruta_id !== grupo.ruta_id ? <Etiqueta>{tr("Otra ruta")}</Etiqueta> : null}
        {x.semanas_coincidencia > 0 ? (
          <Etiqueta fondo={C.goldSoft} color={C.goldDark}>
            {x.semanas_coincidencia === 1 ? tr("Coincidís 1 semana") : tr("Coincidís {n} semanas", { n: x.semanas_coincidencia })}
          </Etiqueta>
        ) : null}
      </Fila>

      <View style={{ gap: 6 }}>
        {x.ruta_id ? <Dato nombre={tr("Su Camino")} valor={rutaYSalida(x.ruta_id, x.etapa)} /> : null}
        {x.semana_inicio ? (
          <Dato nombre={tr("Sale")} valor={tr("Semana del {formatFecha}", { formatFecha: formatFecha(x.semana_inicio) })} />
        ) : null}
        <Dato nombre={tr("Cómo camina")} valor={`${x.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · ${RITMO_LABEL[x.ritmo]}`} />
        <Dato nombre={tr("Idiomas")} valor={x.idiomas.map((i) => IDIOMA_LABEL[i]).join(", ")} />
        {x.sociabilidad ? (
          <Dato
            nombre={tr("Su forma de ser")}
            valor={[SOCIABILIDADES.find((o) => o.k === x.sociabilidad)?.l, MADRUGARES.find((o) => o.k === x.madrugar)?.l].filter(Boolean).join(" · ")}
          />
        ) : null}
        {x.alojamiento ? <Dato nombre={tr("Duerme en")} valor={ALOJAMIENTOS.find((o) => o.k === x.alojamiento)?.l ?? ""} /> : null}
        {x.paradas && x.paradas.length > 0 ? <Dato nombre={tr("Le gusta")} valor={x.paradas.map((p) => PARADAS_LABEL[p]).join(", ")} /> : null}
      </View>

      <Text style={[t.ayuda, { fontSize: 12.5 }]}>
        {tr("Son datos que ha escrito esa persona. Antes de salir, conoceos en un sitio público o por videollamada.")}
      </Text>
      <Fila>
        <Boton variante="oro" disabled={ocupado} onPress={() => onResponder(true)}>
          {tr("Aceptar")}
        </Boton>
        <Boton variante="suave" disabled={ocupado} onPress={() => onResponder(false)}>
          {tr("Rechazar")}
        </Boton>
      </Fila>
    </View>
  );
}
