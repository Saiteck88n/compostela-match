import { C, cuandoQuedada, diasParaQuedar, textoCuando, tr } from "@compostela/core";
import { CalendarPlus, Check, ChevronDown, ChevronUp, MapPin, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBorrador } from "@/lib/borrador";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import {
  ErrorQuedada,
  cancelarQuedada,
  marcarRespuestasVistas,
  proponerQuedada,
  quedadasDe,
  responderQuedada,
  type Donde,
  type Quedada,
} from "@/lib/quedadas-remoto";
import { supabase } from "@/lib/supabase";
import { aLaVista, mantenerAlDia } from "@/lib/tiempo-real";
import { Boton, Campo, Chip, Fila, s } from "./ui";

const msg = (e: unknown) => (e instanceof ErrorQuedada ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));

/**
 * Quedadas de un chat o grupo: las próximas (con «Voy» / «No puedo») y el
 * botón para proponer una. Al proponerla se avisa en el chat con un mensaje.
 */
export function Quedadas({ donde, alProponer }: { donde: Donde; alProponer?: (texto: string) => void }) {
  const sb = supabase!;
  const [lista, setLista] = useState<Quedada[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  /** Quedada que se está a punto de cancelar (se pregunta en su tarjeta). */
  const [aCancelar, setACancelar] = useState<number | null>(null);
  const clave = "con" in donde ? `c:${donde.con}` : `g:${donde.grupo}`;
  const { height: alto } = useWindowDimensions();
  /** Ocultas o a la vista, según lo último que se eligió en este chat. Con más de una, empiezan ocultas. */
  const [elegido, setElegido] = useBorrador<boolean | null>(`quedadas.${clave}`, null);
  const desplegadas = elegido ?? lista.length === 1;
  const porContestar = lista.filter((q) => !q.mia && q.mi_respuesta === null).length;
  const Flecha = desplegadas ? ChevronUp : ChevronDown;

  const cargar = useCallback(() => {
    // Primero se marcan como vistas y luego se leen: así, una respuesta que
    // llegue entre medias sigue saliendo como nueva.
    const marcar = aLaVista() ? marcarRespuestasVistas(sb, donde).catch(() => {}) : Promise.resolve();
    marcar.then(() => quedadasDe(sb, donde)).then(setLista);
    // `clave` identifica `donde`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, clave]);

  useEffect(() => mantenerAlDia(["quedada"], cargar), [cargar]);

  async function responder(q: Quedada, voy: boolean) {
    setOcupado(true);
    try {
      await responderQuedada(sb, q.id, voy);
      cargar();
    } catch (e) {
      avisar(tr("No se ha podido"), msg(e));
    } finally {
      setOcupado(false);
    }
  }

  async function cancelar(q: Quedada) {
    setOcupado(true);
    try {
      await cancelarQuedada(sb, q.id);
      setACancelar(null);
      cargar();
    } catch (e) {
      avisar(tr("No se ha podido"), msg(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={{ paddingHorizontal: 12, paddingTop: 4, gap: 4, borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        {lista.length > 0 && (
          <Pressable
            onPress={() => setElegido(!desplegadas)}
            accessibilityRole="button"
            accessibilityLabel={
              tr("Quedadas ({n})", { n: lista.length }) + (porContestar > 0 ? `, ${tr("{n} sin contestar", { n: porContestar })}` : "")
            }
            accessibilityState={{ expanded: desplegadas }}
            aria-expanded={desplegadas}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, flexShrink: 1 }}
          >
            <MapPin size={16} color={C.goldDark} />
            <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.text, flexShrink: 1 }} numberOfLines={1}>
              {tr("Quedadas ({n})", { n: lista.length })}
            </Text>
            {!desplegadas && porContestar > 0 && (
              <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: C.coralFuerte, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 12, color: C.blanco }}>{porContestar}</Text>
              </View>
            )}
            <Flecha size={18} color={C.textDim} />
          </Pressable>
        )}
        <Pressable
          onPress={() => setAbierto(true)}
          accessibilityRole="button"
          style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 }}
        >
          <CalendarPlus size={16} color={C.sky} />
          <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.sky }}>{tr("Proponer quedada")}</Text>
        </Pressable>
      </View>
      {lista.length > 0 && desplegadas && (
        // Con muchas quedadas se desplazan aquí dentro: el chat siempre se ve.
        <ScrollView style={{ maxHeight: Math.round(alto * 0.4) }} contentContainerStyle={{ gap: 8 }} nestedScrollEnabled>
          {lista.map((q) => (
            <View key={q.id} style={[s.tarjeta, { padding: 12, gap: 6, borderColor: C.gold, borderWidth: 1.5 }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <MapPin size={16} color={C.goldDark} />
                <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text, flex: 1 }} numberOfLines={2}>
                  {q.lugar}
                </Text>
              </View>
              <Text style={[t.dim, { fontSize: 13 }]}>
                {textoCuando(q.cuando)} · {q.mia ? tr("la propones tú") : tr("propone {usuario}", { usuario: q.creador })}
              </Text>
              {q.nota ? <Text style={[t.cuerpo, { fontSize: 14 }]}>{q.nota}</Text> : null}
              <Text style={[t.ayuda]}>
                {q.van.length ? tr("Van: {lista}", { lista: q.van.join(", ") }) : tr("Aún no va nadie")}
                {q.no_pueden ? ` · ${tr("{n} no pueden", { n: q.no_pueden })}` : ""}
              </Text>
              {q.mia && aCancelar === q.id ? (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <Text style={[t.cuerpo, { fontFamily: F.heavy }]} accessibilityLiveRegion="polite">
                    {tr("¿Cancelar la quedada?")} {tr("Desaparecerá para todos.")}
                  </Text>
                  <Fila>
                    <Boton onPress={() => cancelar(q)} disabled={ocupado}>
                      {tr("Sí")}
                    </Boton>
                    <Boton variante="suave" onPress={() => setACancelar(null)} disabled={ocupado}>
                      {tr("No")}
                    </Boton>
                  </Fila>
                </View>
              ) : q.mia ? (
                <Boton variante="texto" onPress={() => setACancelar(q.id)}>
                  {tr("Cancelar quedada")}
                </Boton>
              ) : (
                <Fila>
                  <Chip active={q.mi_respuesta === true} icon={Check} onPress={() => !ocupado && responder(q, true)}>
                    {tr("Voy")}
                  </Chip>
                  <Chip active={q.mi_respuesta === false} icon={X} onPress={() => !ocupado && responder(q, false)}>
                    {tr("No puedo")}
                  </Chip>
                </Fila>
              )}
            </View>
          ))}
        </ScrollView>
      )}
      {abierto && (
        <FormQuedada
          onCerrar={() => setAbierto(false)}
          onEnviar={async (lugar, cuando, nota) => {
            await proponerQuedada(sb, donde, lugar, cuando, nota);
            setAbierto(false);
            cargar();
            alProponer?.(`📍 ${tr("Propongo quedar")}: ${lugar} · ${textoCuando(cuando.toISOString())}${nota ? ` · ${nota}` : ""}`);
          }}
        />
      )}
    </View>
  );
}

function FormQuedada({
  onCerrar,
  onEnviar,
}: {
  onCerrar: () => void;
  onEnviar: (lugar: string, cuando: Date, nota: string) => Promise<void>;
}) {
  const [dias] = useState(() => diasParaQuedar(new Date()));
  const [dia, setDia] = useState(1);
  const [hora, setHora] = useState("07:00");
  const [lugar, setLugar] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    const cuando = cuandoQuedada(dias[dia].fecha, hora);
    if (!lugar.trim()) return setError(tr("Pon dónde quedáis."));
    if (!cuando) return setError(tr("Escribe la hora así: 7:30"));
    if (cuando.getTime() < Date.now() - 60 * 60 * 1000) return setError(tr("Esa hora ya ha pasado."));
    setEnviando(true);
    setError("");
    try {
      await onEnviar(lugar, cuando, nota);
    } catch (e) {
      setError(msg(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onCerrar}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={s.modalCabecera}>
          <Text style={t.titulo}>{tr("Proponer quedada")}</Text>
          <Boton variante="texto" onPress={onCerrar}>
            {tr("Cerrar")}
          </Boton>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 8 }}>
            <Text style={t.etiqueta}>{tr("DÓNDE")}</Text>
            <Campo
              value={lugar}
              onChangeText={setLugar}
              maxLength={80}
              placeholder={tr("Ej: puerta de la iglesia de Sarria")}
              accessibilityLabel={tr("Dónde quedáis")}
            />
            <Text style={t.ayuda}>{tr("Mejor un sitio público y fácil de encontrar.")}</Text>
          </View>
          <View style={{ gap: 8 }}>
            <Text style={t.etiqueta}>{tr("QUÉ DÍA")}</Text>
            <Fila>
              {dias.map((d, i) => (
                <Chip key={d.etiqueta} active={dia === i} onPress={() => setDia(i)}>
                  {d.etiqueta}
                </Chip>
              ))}
            </Fila>
          </View>
          <View style={{ gap: 8 }}>
            <Text style={t.etiqueta}>{tr("A QUÉ HORA")}</Text>
            <Campo value={hora} onChangeText={setHora} maxLength={5} placeholder="07:00" accessibilityLabel={tr("Hora")} />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={t.etiqueta}>{tr("NOTA (OPCIONAL)")}</Text>
            <Campo
              value={nota}
              onChangeText={setNota}
              maxLength={140}
              placeholder={tr("Ej: salimos juntos hacia Portomarín")}
              accessibilityLabel={tr("Nota")}
            />
          </View>
          {error ? <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text> : null}
          <Boton variante="oro" icon={CalendarPlus} onPress={enviar} disabled={enviando}>
            {tr("Proponer")}
          </Boton>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
