import {
  C,
  formatFecha,
  formatNum,
  hoyISO,
  kmQueFaltan,
  ritmoMarcha,
  textoReloj,
  textoRitmo,
  tiempoMarcha,
  tiempoQueFalta,
  tr,
  type Marcha,
} from "@compostela/core";
import { ChevronDown, ChevronUp, Flag, Pause, PictureInPicture2, Play, Timer, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Platform, Text, View } from "react-native";
import { ofrecerBurbuja, useBurbuja } from "@/lib/burbuja";
import { avisar, avisarConAjustes, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { useMarcha } from "@/lib/marcha";
import { pedirPermisoUbicacion } from "@/lib/sello-automatico";
import { Boton, Fila, Selector, s } from "./ui";

/** Un número grande con su nombre debajo. */
function Dato({ valor, nombre }: { valor: string; nombre: string }) {
  return (
    <View style={{ minWidth: "44%", flexGrow: 1 }} accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <Text style={{ fontFamily: F.heavy, fontSize: 22, color: C.sky, fontVariant: ["tabular-nums"] }}>{valor}</Text>
      <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.textDim }}>{nombre}</Text>
    </View>
  );
}

function Parciales({ segundos }: { segundos: number[] }) {
  const [todos, setTodos] = useState(false);
  const desde = todos ? 0 : Math.max(0, segundos.length - 3);
  if (!segundos.length) return null;
  return (
    <View style={{ gap: 4 }}>
      <Text style={t.dim}>{tr("Ritmo de cada kilómetro")}</Text>
      {segundos.slice(desde).map((x, i) => (
        <View key={desde + i} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={[t.cuerpo, { fontSize: 14 }]}>{tr("Kilómetro {n}", { n: desde + i + 1 })}</Text>
          <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.text }}>{textoReloj(x * 1000)}</Text>
        </View>
      ))}
      {segundos.length > 3 && (
        <Boton variante="texto" icon={todos ? ChevronUp : ChevronDown} onPress={() => setTodos((v) => !v)}>
          {todos ? tr("Ver menos") : tr("Ver todos")}
        </Boton>
      )}
    </View>
  );
}

type EtapaMarcha = Pick<Marcha, "rutaId" | "orden" | "desde" | "hasta" | "modo" | "kmEtapa">;

/**
 * Cronómetro, distancia, lo que falta y ritmo de la etapa. Todo se queda en el
 * móvil, así que vale también fuera del viaje (para entrenar).
 */
export function EtapaEnMarcha({
  dueno,
  etapas,
}: {
  /** De quién son las caminatas de este móvil. */
  dueno: string;
  /** Con una, es la de hoy; con varias (fuera del viaje), se elige; sin ninguna, solo terminar, ver y borrar. */
  etapas: EtapaMarcha[];
}) {
  const { marcha, historial, cargada, sinSenal, imprecisa, sinAviso, empezar, pausar, seguir, terminar, borrarHistorial } = useMarcha(dueno);
  const burbuja = useBurbuja();
  const [ahora, setAhora] = useState(() => Date.now());
  const [elegida, setElegida] = useState<number | null>(null);
  const etapa = etapas.find((e) => e.orden === elegida) ?? etapas[0];
  const [verHistorial, setVerHistorial] = useState(false);
  const corriendo = marcha !== null && marcha.corre !== null;

  useEffect(() => {
    if (!corriendo) return;
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [corriendo]);

  async function conPermiso(accion: () => Promise<void>) {
    if (await pedirPermisoUbicacion()) {
      setAhora(Date.now());
      await accion();
      return ofrecerBurbuja();
    }
    if (Platform.OS === "web") {
      avisar(tr("Sin permiso de ubicación"), tr("Permite la ubicación para esta app en el navegador y vuelve a intentarlo."));
    } else {
      avisarConAjustes(
        tr("Sin permiso de ubicación"),
        tr("Permite la ubicación para esta app en los Ajustes del móvil y vuelve a intentarlo."),
        () => Linking.openSettings().catch(() => {}),
      );
    }
  }

  if (!cargada || (!etapa && !marcha && !historial.length)) return null;

  const ms = marcha ? tiempoMarcha(marcha, ahora) : 0;
  const ritmo = marcha ? ritmoMarcha(marcha.km, ms) : null;
  const falta = marcha ? tiempoQueFalta(marcha, ahora) : null;

  return (
    <View style={[s.tarjeta, { gap: 12 }]}>
      {marcha ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Timer size={18} color={C.sky} />
            <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.text, flex: 1 }}>
              {corriendo ? tr("Etapa en marcha") : tr("En pausa")} · {marcha.desde} → {marcha.hasta}
            </Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 12, columnGap: 16 }}>
            <Dato valor={textoReloj(ms)} nombre={tr("tiempo")} />
            <Dato valor={`${formatNum(marcha.km, 2)} km`} nombre={tr("recorridos")} />
            <Dato valor={`${formatNum(kmQueFaltan(marcha))} km`} nombre={tr("faltan (aprox.)")} />
            <Dato valor={ritmo === null ? "–" : `${textoRitmo(ritmo)} /km`} nombre={tr("ritmo medio")} />
          </View>
          {falta !== null && falta > 0 && (
            <Text style={t.ayuda}>
              {tr("A este ritmo te quedan unas {h} h {m} min.", {
                h: Math.floor(falta / 3_600_000),
                m: Math.floor(falta / 60_000) % 60,
              })}
            </Text>
          )}
          {sinSenal && corriendo && (
            <Text style={[t.ayuda, { color: C.coral }]}>{tr("Sin señal de GPS. El tiempo sigue contando.")}</Text>
          )}
          {imprecisa && !sinSenal && corriendo && (
            <Text style={[t.ayuda, { color: C.coral }]}>
              {tr("La ubicación llega poco precisa y no podemos medir la distancia. Si sigue así, activa la ubicación precisa para esta app en los ajustes.")}
            </Text>
          )}
          {sinAviso && corriendo && <Text style={t.ayuda}>{tr("Sin permiso de notificaciones no verás el aviso fijo, pero la etapa se mide igual.")}</Text>}
          <Parciales segundos={marcha.parciales} />
          <Fila>
            {corriendo ? (
              <Boton variante="suave" icon={Pause} onPress={pausar}>
                {tr("Pausar")}
              </Boton>
            ) : (
              <Boton variante="oro" icon={Play} onPress={() => conPermiso(seguir)}>
                {tr("Seguir")}
              </Boton>
            )}
            <Boton
              variante="texto"
              icon={Flag}
              onPress={() =>
                confirmar({
                  titulo: tr("¿Terminar la etapa?"),
                  texto: tr("Se para el reloj y el resumen queda guardado en este móvil."),
                  boton: tr("Terminar"),
                  alAceptar: terminar,
                })
              }
            >
              {tr("Terminar")}
            </Boton>
          </Fila>
        </>
      ) : etapa ? (
        <>
          {etapas.length > 1 && (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Timer size={18} color={C.sky} />
                <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text, flex: 1 }}>{tr("Mide tu caminata")}</Text>
              </View>
              <Text style={t.ayuda}>
                {tr("Tiempo, distancia y ritmo, también para entrenar antes del viaje. No marca tu etapa ni sella tu credencial.")}
              </Text>
              <Selector
                titulo={tr("Etapa que mides")}
                valor={etapa.orden}
                opciones={etapas.map((e) => ({ valor: e.orden, etiqueta: `${e.desde} → ${e.hasta}` }))}
                onCambio={setElegida}
              />
            </>
          )}
          <Boton variante="suave" icon={Play} onPress={() => conPermiso(() => empezar(etapa))}>
            {tr("Empezar a caminar")}
          </Boton>
        </>
      ) : null}
      <Text style={[t.ayuda, { fontSize: 12.5 }]}>
        {Platform.OS === "web"
          ? tr("Mide con la app abierta y la pantalla encendida: intentamos que no se apague mientras caminas. Todo se queda en este móvil y se borra al cerrar sesión.")
          : tr("Mide también con la pantalla apagada: mientras caminas verás un aviso de que se usa tu ubicación, y gasta algo más de batería. Todo se queda en este móvil y se borra al cerrar sesión.")}
      </Text>
      {burbuja.disponible && (
        <Boton variante="texto" icon={PictureInPicture2} onPress={burbuja.cambiar}>
          {burbuja.activa ? tr("Quitar la ventana flotante") : tr("Poner la ventana flotante")}
        </Boton>
      )}
      {historial.length > 0 && !marcha && (
        <>
          <Boton variante="texto" icon={verHistorial ? ChevronUp : ChevronDown} onPress={() => setVerHistorial((v) => !v)}>
            {tr("Tus caminatas ({n})", { n: historial.length })}
          </Boton>
          {verHistorial && (
            <>
              {historial.map((c) => {
                const r = ritmoMarcha(c.km, c.segundos * 1000);
                return (
                  <View key={c.inicio} style={{ gap: 6, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 }}>
                    <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.text }}>
                      {formatFecha(hoyISO(new Date(c.inicio)))} · {c.desde} → {c.hasta}
                    </Text>
                    <Text style={t.dim}>
                      {formatNum(c.km, 2)} km · {textoReloj(c.segundos * 1000)}
                      {r === null ? "" : ` · ${textoRitmo(r)} /km`}
                    </Text>
                    <Parciales segundos={c.parciales} />
                  </View>
                );
              })}
              <Boton
                variante="texto"
                icon={Trash2}
                onPress={() =>
                  confirmar({
                    titulo: tr("¿Borrar tus caminatas?"),
                    texto: tr("Solo están en este móvil: no se pueden recuperar."),
                    boton: tr("Borrar"),
                    alAceptar: borrarHistorial,
                  })
                }
              >
                {tr("Borrar mis caminatas")}
              </Boton>
            </>
          )}
        </>
      )}
    </View>
  );
}
