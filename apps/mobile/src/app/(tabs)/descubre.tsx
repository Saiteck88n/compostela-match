import {
  C,
  GRUPOS_DEMO,
  PERSONAS,
  RITMO_LABEL,
  compatGrupo,
  compatPersona,
  formatFecha,
  rutaPorId,
  type Grupo,
  type PerfilUsuario,
  type Persona,
  tr,
  textoPlazas,
} from "@compostela/core";
import { Calendar, Handshake, Sparkles, UserRound, Users, X, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Animated, PanResponder, Pressable, Text, View } from "react-native";
import { AntesDelContenido, Pantalla } from "@/components/Pantalla";
import { AvatarStack, ModoIcon, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { DescubreServidor } from "@/components/DescubreServidor";
import { GruposServidor } from "@/components/GruposServidor";
import { Segmentos, useSeccion } from "@/components/Segmentos";
import { usePerfil, usePerfilSeguro } from "@/lib/perfil-store";

type DeckMode = "personas" | "grupos";
type Card = Persona | Grupo;
type Dir = "like" | "pass";

const UMBRAL_SWIPE = 110;

/** Gesto de deslizar la tarjeta: a la derecha conecta, a la izquierda pasa. */
function crearGesto(pos: Animated.ValueXY, alSoltar: (dir: Dir) => void) {
  return PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: 0 }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > UMBRAL_SWIPE) alSoltar("like");
      else if (g.dx < -UMBRAL_SWIPE) alSoltar("pass");
      else Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
    },
  });
}

function esPersona(item: Card): item is Persona {
  return "bio" in item;
}

const MODOS: { k: DeckMode; l: string; i: LucideIcon }[] = [
  { k: "personas", get l() { return tr("Personas"); }, i: UserRound },
  { k: "grupos", get l() { return tr("Grupos"); }, i: Users },
];

function ContenidoTarjeta({ item, perfil }: { item: Card; perfil: PerfilUsuario }) {
  const score = esPersona(item) ? compatPersona(perfil, item) : compatGrupo(perfil, item);
  const modoTxt = `${item.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · ${RITMO_LABEL[item.ritmo]}`;
  return (
    <>
      {esPersona(item) ? (
        <View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: item.color, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: F.display, color: "#fff", fontSize: 19 }}>{item.nombre[0]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>
                {item.nombre}, {item.edad}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                <ModoIcon modo={item.modo} color={C.textDim} />
                <Text style={t.dim}>{modoTxt}</Text>
              </View>
              <Text style={[t.etiqueta, { marginTop: 2, letterSpacing: 0 }]}>{rutaPorId(item.rutaId).nombre}</Text>
            </View>
          </View>
          <Text style={[t.cuerpo, { marginTop: 16, lineHeight: 21 }]}>{item.bio}</Text>
        </View>
      ) : (
        <View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <AvatarStack colors={item.miembros} />
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: C.skySoft }}>
              <Text style={{ fontFamily: F.heavy, fontSize: 11, color: C.skyDark }}>
                {textoPlazas(item.plazasOcupadas, item.plazasTotal)}
              </Text>
            </View>
          </View>
          <Text style={{ fontFamily: F.display, fontSize: 20, color: C.text, marginTop: 12 }}>{item.nombre}</Text>
          <Text style={[t.etiqueta, { letterSpacing: 0 }]}>{rutaPorId(item.rutaId).nombre}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
            <ModoIcon modo={item.modo} color={C.textDim} />
            <Text style={t.dim}>{modoTxt}</Text>
            <Calendar size={12} color={C.textDim} />
            <Text style={t.dim}>{formatFecha(item.fecha)}</Text>
          </View>
          <Text style={[t.cuerpo, { marginTop: 14, lineHeight: 21 }]}>{item.descripcion}</Text>
        </View>
      )}

      <View accessibilityLabel={tr("Compatibilidad {score} por ciento", { score })}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={{ fontFamily: F.heavy, fontSize: 11, color: C.textDim }}>{tr("COMPATIBILIDAD")}</Text>
          <Text style={{ fontFamily: F.heavy, fontSize: 11, color: C.goldDark }}>{score}%</Text>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.cardSoft }}>
          <View style={{ height: 8, borderRadius: 4, width: `${score}%`, backgroundColor: C.gold }} />
        </View>
      </View>
    </>
  );
}

const SECCIONES = ["personas", "grupos"] as const;

/** Descubre: personas y grupos reales con servidor; datos de ejemplo en modo local. */
export default function DescubreTab() {
  const { modo } = usePerfil();
  const [ver, setVer] = useSeccion(SECCIONES, "personas");
  // En modo local, la demostración ya trae su propio selector.
  if (modo !== "servidor") return <DescubreDemo />;
  return (
    <AntesDelContenido.Provider value={<Segmentos valor={ver} alCambiar={setVer} opciones={MODOS.map(({ k, l, i }) => ({ k, l, Icon: i }))} />}>
      {ver === "grupos" ? <GruposServidor seccion="descubrir" /> : <DescubreServidor />}
    </AntesDelContenido.Provider>
  );
}

function DescubreDemo() {
  const { perfil } = usePerfilSeguro();
  const [modo, setModo] = useState<DeckMode>("personas");
  // Primero los de tu ruta (son datos de ejemplo: así se ve la idea).
  const [deckP, setDeckP] = useState<Persona[]>(() =>
    [...PERSONAS].sort((a, b) => Number(b.rutaId === perfil.rutaId) - Number(a.rutaId === perfil.rutaId)),
  );
  const [deckG, setDeckG] = useState<Grupo[]>(() =>
    [...GRUPOS_DEMO].sort((a, b) => Number(b.rutaId === perfil.rutaId) - Number(a.rutaId === perfil.rutaId)),
  );
  const [matches, setMatches] = useState<Card[]>([]);
  // Valores estables entre renders: se crean una vez con useState.
  const [pos] = useState(() => new Animated.ValueXY());
  const [animando, setAnimando] = useState(false);

  const deck: Card[] = modo === "personas" ? deckP : deckG;
  const current = deck[0];

  function retirar(dir: Dir) {
    const actual = current;
    if (!actual || animando) return;
    setAnimando(true);
    Animated.timing(pos, {
      toValue: { x: dir === "like" ? 500 : -500, y: 0 },
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      if (dir === "like") setMatches((ms) => [...ms, actual]);
      if (modo === "personas") setDeckP((d) => d.slice(1));
      else setDeckG((d) => d.slice(1));
      pos.setValue({ x: 0, y: 0 });
      setAnimando(false);
    });
  }

  // Se recrea en cada render para ver siempre la tarjeta actual. Durante el
  // arrastre no hay renders (la posición es un valor animado), así que el
  // gesto en curso no se interrumpe.
  const pan = crearGesto(pos, retirar);

  const rotate = pos.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ["-10deg", "0deg", "10deg"] });

  return (
    <Pantalla>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <View>
          <Text style={t.etiqueta}>{tr("DESCUBRE")}</Text>
          <Text style={t.titulo}>{tr("Encuentra tu compañía")}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessibilityLabel={matches.length === 1 ? tr("1 conexión") : tr("{n} conexiones", { n: matches.length })}>
          <Handshake size={14} color={C.sky} />
          <Text style={t.dim}>{matches.length}</Text>
        </View>
      </View>

      <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 10, marginBottom: 14 }}>
        <Text style={{ fontFamily: F.heavy, fontSize: 12.5, color: C.goldDark }}>
          {tr("Datos de ejemplo: así se verá cuando haya peregrinos reales en tu ruta.")}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 20, padding: 4, borderRadius: 16, backgroundColor: C.cardSoft, alignSelf: "flex-start" }}>
        {MODOS.map((o) => {
          const active = modo === o.k;
          const Icon = o.i;
          return (
            <Pressable
              key={o.k}
              onPress={() => setModo(o.k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, minHeight: 44, borderRadius: 12, backgroundColor: active ? C.card : "transparent" }}
            >
              <Icon size={14} color={active ? C.text : C.textDim} />
              <Text style={{ fontFamily: F.heavy, fontSize: 13, color: active ? C.text : C.textDim }}>{o.l}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ height: 380 }}>
        {!current && (
          <View style={[s.tarjeta, { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, borderStyle: "dashed" }]}>
            <Sparkles color={C.gold} />
            <Text style={[t.ayuda, { fontSize: 14 }]}>
              {modo === "personas" ? tr("No hay más peregrinos por ahora.") : tr("No hay más grupos por ahora.")}
            </Text>
          </View>
        )}

        {/* Solo pintamos 2 tarjetas: la de arriba y un vistazo de la siguiente. */}
        {deck
          .slice(0, 2)
          .reverse()
          .map((item) => {
            const isTop = item.id === current?.id;
            const base = [
              s.tarjeta,
              {
                position: "absolute" as const,
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                padding: 20,
                justifyContent: "space-between" as const,
                shadowColor: "#2E3A34",
                shadowOpacity: 0.08,
                shadowRadius: 15,
                shadowOffset: { width: 0, height: 10 },
                elevation: isTop ? 4 : 2,
              },
            ];
            if (!isTop) {
              return (
                <View key={`${modo}-${item.id}`} style={[base, { transform: [{ translateY: 10 }, { scale: 0.96 }] }]}>
                  <ContenidoTarjeta item={item} perfil={perfil} />
                </View>
              );
            }
            return (
              <Animated.View
                key={`${modo}-${item.id}`}
                {...pan.panHandlers}
                style={[base, { transform: [{ translateX: pos.x }, { rotate }] }]}
              >
                <ContenidoTarjeta item={item} perfil={perfil} />
              </Animated.View>
            );
          })}
      </View>

      {current && (
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 24, marginTop: 24 }}>
          <Pressable
            onPress={() => retirar("pass")}
            disabled={animando}
            accessibilityRole="button"
            accessibilityLabel={tr("Pasar")}
            style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.coralSoft, alignItems: "center", justifyContent: "center" }}
          >
            <X color={C.coral} />
          </Pressable>
          <Pressable
            onPress={() => retirar("like")}
            disabled={animando}
            accessibilityRole="button"
            accessibilityLabel={tr("Caminar juntos")}
            style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" }}
          >
            <Handshake color={C.onGold} />
          </Pressable>
        </View>
      )}
    </Pantalla>
  );
}
