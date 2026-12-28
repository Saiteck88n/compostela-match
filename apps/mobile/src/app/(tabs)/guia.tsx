import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  C,
  CATEGORIAS_LLEVAR,
  consejos,
  type Modo,
  enlaceLugar,
  idiomaApp,
  lugaresDeRuta,
  nombreCategoria,
  nombreTipoLugar,
  queLlevar,
  rutaPorId,
  tr,
  type ElementoLlevar,
} from "@compostela/core";
import { Backpack, Check, ExternalLink, Landmark, Lightbulb, MapPin } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Pantalla } from "@/components/Pantalla";
import { useSeccion } from "@/components/Segmentos";
import { Etiqueta, OpcionCard, s } from "@/components/ui";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";

/** Lo que ya está en la mochila se guarda solo en este dispositivo. */
const CLAVE_MOCHILA = "compostela:mochila";

const SECCIONES = ["llevar", "visitar", "consejos"] as const;
type Seccion = (typeof SECCIONES)[number];

function abrir(url: string) {
  Linking.openURL(url).catch(() => avisar(tr("No se ha podido abrir el enlace"), url));
}

function Pestanas({ valor, onCambio }: { valor: Seccion; onCambio: (s: Seccion) => void }) {
  const opciones: { k: Seccion; l: string; Icon: typeof Backpack }[] = [
    { k: "llevar", l: tr("Qué llevar"), Icon: Backpack },
    { k: "visitar", l: tr("Qué visitar"), Icon: Landmark },
    { k: "consejos", l: tr("Consejos"), Icon: Lightbulb },
  ];
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6, backgroundColor: C.cardSoft, borderRadius: 14, padding: 4, marginBottom: 20 }}>
      {opciones.map(({ k, l, Icon }) => {
        const activa = valor === k;
        return (
          <Pressable
            key={k}
            onPress={() => onCambio(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 6,
              backgroundColor: activa ? C.card : "transparent",
            }}
          >
            <Icon size={15} color={activa ? C.text : C.textDim} />
            <Text style={{ fontFamily: F.heavy, fontSize: 13, color: activa ? C.text : C.textDim }}>{l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Fuente({ url }: { url: string }) {
  return (
    <Pressable
      onPress={() => abrir(url)}
      accessibilityRole="link"
      accessibilityLabel={tr("Ver la fuente")}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32 }}
    >
      <ExternalLink size={12} color={C.textDim} />
      <Text style={[t.ayuda, { fontSize: 13 }]}>{tr("Fuente")}</Text>
    </Pressable>
  );
}

function QueLlevar({ modo }: { modo: "pie" | "bici" }) {
  const [hechos, setHechos] = useState<string[]>([]);
  const [soloImprescindible, setSoloImprescindible] = useState(false);

  useEffect(() => {
    let vivo = true;
    AsyncStorage.getItem(CLAVE_MOCHILA)
      .then((bruto) => {
        if (!vivo || !bruto) return;
        const lista: unknown = JSON.parse(bruto);
        if (Array.isArray(lista)) setHechos(lista.filter((x): x is string => typeof x === "string"));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  function alternar(id: string) {
    setHechos((prev) => {
      const nuevo = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      AsyncStorage.setItem(CLAVE_MOCHILA, JSON.stringify(nuevo)).catch(() => {});
      return nuevo;
    });
  }

  const todos = queLlevar(modo);
  const visibles = soloImprescindible ? todos.filter((e) => e.imprescindible) : todos;
  const listos = todos.filter((e) => hechos.includes(e.id)).length;
  const porCategoria = CATEGORIAS_LLEVAR.map((c) => ({ c, elementos: visibles.filter((e) => e.categoria === c) })).filter(
    (g) => g.elementos.length > 0,
  );

  return (
    <View style={{ gap: 18 }}>
      <View style={[s.tarjeta, { gap: 8, backgroundColor: C.goldSoft, borderColor: C.goldSoft }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.text }}>{tr("Mochila lista")}</Text>
          <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.goldDark }}>
            {tr("{listos} de {total}", { listos, total: todos.length })}
          </Text>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.card, overflow: "hidden" }}>
          <View style={{ height: 8, width: `${todos.length ? Math.round((listos / todos.length) * 100) : 0}%`, backgroundColor: C.gold }} />
        </View>
        <Text style={[t.ayuda, { color: C.text }]}>
          {tr("Que la mochila no pase del 10 % de tu peso (y como mucho unos 8 kg).")}
        </Text>
      </View>

      <OpcionCard
        titulo={tr("Solo lo imprescindible")}
        descripcion={tr("Oculta lo opcional para ir a lo básico.")}
        active={soloImprescindible}
        onPress={() => setSoloImprescindible((v) => !v)}
      />

      {porCategoria.map(({ c, elementos }) => (
        <View key={c} style={{ gap: 4 }}>
          <Text style={[t.etiqueta, { marginBottom: 4 }]}>{nombreCategoria(c).toUpperCase()}</Text>
          {elementos.map((e) => (
            <ElementoMochila key={e.id} e={e} hecho={hechos.includes(e.id)} onAlternar={() => alternar(e.id)} />
          ))}
        </View>
      ))}
    </View>
  );
}

function ElementoMochila({ e, hecho, onAlternar }: { e: ElementoLlevar; hecho: boolean; onAlternar: () => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Pressable
        onPress={onAlternar}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: hecho }}
        aria-checked={hecho}
        accessibilityLabel={e.nombre}
        hitSlop={8}
        style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 7,
            borderWidth: 2,
            borderColor: hecho ? C.sky : C.line,
            backgroundColor: hecho ? C.marca : C.card,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {hecho ? <Check size={15} color={C.blanco} /> : null}
        </View>
      </Pressable>
      <View style={{ flex: 1, gap: 2, paddingTop: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Text
            style={{
              fontFamily: F.bold,
              fontSize: 14.5,
              color: hecho ? C.textDim : C.text,
              textDecorationLine: hecho ? "line-through" : "none",
            }}
          >
            {e.nombre}
          </Text>
          {e.imprescindible ? (
            <Etiqueta fondo={C.coralSoft} color={C.coral}>
              {tr("Imprescindible")}
            </Etiqueta>
          ) : null}
        </View>
        {e.nota ? <Text style={t.ayuda}>{e.nota}</Text> : null}
        <Fuente url={e.fuente} />
      </View>
    </View>
  );
}

function QueVisitar({ rutaId, desde, modo }: { rutaId: string; desde: number; modo: Modo }) {
  const ruta = rutaPorId(rutaId);
  const lugares = lugaresDeRuta(rutaId, desde);
  return (
    <View style={{ gap: 12 }}>
      <Text style={[t.ayuda, { fontSize: 13 }]}>
        {tr("Lo más destacado del {ruta}, en el orden en que lo encontrarás.", { ruta: ruta.nombre })}
      </Text>
      {lugares.length === 0 ? (
        <Text style={t.ayuda}>{tr("Todavía no tenemos lugares de esta ruta.")}</Text>
      ) : (
        lugares.map(({ lugar, etapa }) => (
          <View key={lugar.id} style={[s.tarjeta, { gap: 6 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Etiqueta fondo={C.skySoft} color={C.skyDark}>
                {nombreTipoLugar(lugar.tipo)}
              </Etiqueta>
              {etapa !== null && (etapa === 0 || modo === "pie") ? (
                <Text style={t.dim}>{etapa === 0 ? tr("Salida") : tr("Etapa {n}", { n: etapa })}</Text>
              ) : null}
            </View>
            <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text }}>{lugar.nombre}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <MapPin size={12} color={C.textDim} />
              <Text style={t.dim}>{lugar.localidad}</Text>
            </View>
            <Text style={[t.cuerpo, { lineHeight: 20 }]}>{lugar.descripcion}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
              <Pressable
                onPress={() => abrir(enlaceLugar(lugar))}
                accessibilityRole="link"
                style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 }}
              >
                <MapPin size={14} color={C.sky} />
                <Text style={{ fontFamily: F.heavy, fontSize: 13, color: C.sky }}>{tr("Ver en el mapa")}</Text>
              </Pressable>
              <Fuente url={lugar.fuente} />
            </View>
          </View>
        ))
      )}
    </View>
  );
}

function Consejos({ modo }: { modo: Modo }) {
  return (
    <View style={{ gap: 12 }}>
      {consejos(modo).map((c) => (
        <View key={c.id} style={[s.tarjeta, { gap: 6 }]}>
          <Text style={{ fontFamily: F.display, fontSize: 16.5, color: C.text }}>{c.titulo}</Text>
          <Text style={[t.cuerpo, { lineHeight: 20 }]}>{c.texto}</Text>
          <Fuente url={c.fuente} />
        </View>
      ))}
    </View>
  );
}

/** Guía del peregrino: qué llevar, qué visitar en tu ruta y consejos prácticos. */
export default function GuiaTab() {
  const { perfil } = usePerfilSeguro();
  const [seccion, setSeccion] = useSeccion(SECCIONES, "llevar");
  return (
    <Pantalla>
      <Text style={[t.titulo, { marginBottom: 14 }]}>{tr("Prepara tu Camino")}</Text>
      <Pestanas valor={seccion} onCambio={setSeccion} />
      {idiomaApp() !== "es" ? (
        <Text style={[t.ayuda, { marginBottom: 14 }]}>{tr("Por ahora, el contenido de la guía está en español.")}</Text>
      ) : null}
      {seccion === "llevar" && <QueLlevar modo={perfil.modo} />}
      {seccion === "visitar" && <QueVisitar rutaId={perfil.rutaId} desde={perfil.etapa} modo={perfil.modo} />}
      {seccion === "consejos" && <Consejos modo={perfil.modo} />}
      <Text style={[t.ayuda, { fontSize: 13, marginTop: 20 }]}>
        {tr("Contenido revisado con las fuentes enlazadas. Si ves algo desactualizado, cuéntanoslo.")}
      </Text>
    </Pantalla>
  );
}
