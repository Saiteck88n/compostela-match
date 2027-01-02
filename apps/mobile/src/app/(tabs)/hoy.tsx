import {
  C,
  conexionesCerca,
  marchaLibre,
  etapasDeRuta,
  formatFecha,
  formatNum,
  hoyISO,
  lugaresDeEtapa,
  misEtapas,
  mostrarResumenCamino,
  peregrinosCerca,
  resumenCamino,
  textoCuando,
  tramosDeCamino,
  rutaPorId,
  tr,
  viajeEnCurso,
  type Conexion,
  type RecuentoRuta,
  type Tramo,
} from "@compostela/core";
import { router } from "expo-router";
import { ChevronRight, CloudOff, MapPin, Navigation, Share2, Sparkles, Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Image, Linking, Platform, Pressable, Text, View } from "react-native";
import { AvisoMedidas } from "@/components/AvisoMedidas";
import { MapaRuta } from "@/components/MapaRuta";
import { EstoyBien } from "@/components/EstoyBien";
import { EmpezarHoy } from "@/components/EmpezarHoy";
import { EtapaEnMarcha } from "@/components/EtapaEnMarcha";
import { InvitarAmigos } from "@/components/InvitarAmigos";
import { LlegadaSantiago } from "@/components/LlegadaSantiago";
import { PrepararOtroCamino, TusCaminos } from "@/components/OtroCamino";
import { Pantalla } from "@/components/Pantalla";
import { FlechaPintada } from "@/components/Pincelada";
import { PerfilAlturas } from "@/components/PerfilAlturas";
import { TiempoEtapa } from "@/components/TiempoEtapa";
import { Boton, Etiqueta, OpcionCard, s } from "@/components/ui";
import { compartirTexto } from "@/lib/compartir";
import { confirmarLlegada } from "@/lib/confirmar-llegada";
import { avisar, avisarConAjustes } from "@/lib/dialogos";
import { fotosDe, misConexiones, recuentoRuta } from "@/lib/descubrir-remoto";
import { F, espaciado, t } from "@/lib/estilo";
import { ErrorHoy, cambiarEtapaHoy, peregrinosHoyPorEtapa, useEtapaHoy } from "@/lib/hoy-remoto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import {
  pedirPermisoUbicacion,
  selloAutomaticoDisponible,
  useSelloAutomatico,
  useSelloAutomaticoActivo,
} from "@/lib/sello-automatico";
import { misQuedadas, type MiQuedada } from "@/lib/quedadas-remoto";
import { misSellos, quitarSello } from "@/lib/sellos-remoto";
import { sinConexionActivo, uidUltimaSesion, useSinRed } from "@/lib/sin-conexion";
import { supabase } from "@/lib/supabase";

const DIA_MS = 864e5;

/** Días entre dos fechas ISO (b - a), sin que baile la zona horaria. */
function diasEntre(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / DIA_MS);
}

/** La tarjeta del día: blanca, con el amarillo solo en la flecha y el botón. */
const TARJETA_DIA = { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, borderRadius: 22, padding: 18 } as const;

/**
 * Pantalla de inicio: tu etapa de hoy, quién camina cerca, el mapa del tramo
 * y tu credencial con los sellos de las etapas que has marcado.
 */
export default function HoyTab() {
  const { perfil, sesion } = usePerfilSeguro();
  const sb = supabase;
  const dueno = sesion?.user.id ?? uidUltimaSesion() ?? "local";
  const ruta = rutaPorId(perfil.rutaId);
  const etapas = etapasDeRuta(ruta.id);
  const hoy = hoyISO();
  const deViaje = !!perfil.fechaInicio && viajeEnCurso(perfil.fechaInicio, perfil.dias, hoy);
  const diaDeViaje = perfil.fechaInicio ? diasEntre(perfil.fechaInicio, hoy) + 1 : 0;

  const { etapa: marcada, buscando, guardadas } = useEtapaHoy(sesion?.user.id, ruta.id);
  const [sellos, setSellos] = useState<number[]>([]);
  const [conexiones, setConexiones] = useState<Conexion[]>([]);
  const [porEtapa, setPorEtapa] = useState<Map<number, number>>(new Map());
  const [fotosCerca, setFotosCerca] = useState<Record<string, string>>({});
  const [quedadas, setQuedadas] = useState<MiQuedada[]>([]);
  const [recuento, setRecuento] = useState<RecuentoRuta | null>(null);
  const [ocupado, setOcupado] = useState(false);
  /** Sube al empezar otro Camino: hay que volver a pedir sellos y viajes guardados. */
  const [viajes, setViajes] = useState(0);
  const sinRed = useSinRed();

  useEffect(() => {
    if (!sb) return;
    let vivo = true;
    misQuedadas(sb).then((q) => vivo && setQuedadas(q));
    misSellos(sb, ruta.id)
      .then((x) => vivo && setSellos(x))
      .catch(() => {});
    peregrinosHoyPorEtapa(sb).then((m) => vivo && setPorEtapa(m));
    misConexiones(sb)
      .then(async (cs) => {
        const enCamino = cs.filter((c) => c.etapa_hoy !== null && c.ruta_id === ruta.id);
        if (!vivo) return;
        setConexiones(enCamino);
        if (enCamino.length) {
          const f = await fotosDe(sb, enCamino.map((x) => x.id)).catch(() => ({}) as Record<string, string>);
          if (vivo) setFotosCerca(f);
        }
      })
      .catch(() => {});
    recuentoRuta(sb)
      .then((r) => vivo && setRecuento(r))
      .catch(() => {});
    return () => {
      vivo = false;
    };
    // Al cambiar la etapa o volver la cobertura se recarga todo.
  }, [sb, ruta.id, guardadas, sinRed, viajes]);

  // Con nombre, solo tus conexiones; del resto, cuántos hay (y solo si son 3 o más).
  const cerca = conexionesCerca(conexiones, ruta.id, marcada).slice(0, 3);
  const anonimos = peregrinosCerca(porEtapa, marcada);

  // Tu Camino, contado desde donde empiezas: a pie, una etapa cada día; en bici, varias.
  const enBici = perfil.modo === "bici";
  const visibles = misEtapas(ruta.id, perfil.etapa);
  const tramos = tramosDeCamino(visibles, perfil.modo, perfil.ritmo);
  const selladoTramo = (x: Tramo) => x.etapas.every((e) => sellos.includes(e.orden));
  // Etapa de hoy: la que marcaste; si no, la que te tocaría según tus días de viaje.
  const etapaHoy =
    tramos.find((x) => x.etapas.some((e) => e.orden === marcada)) ?? (deViaje ? tramos[diaDeViaje - 1] : undefined) ?? tramos[0];
  const marcadaHoy = !!etapaHoy && etapaHoy.etapas.some((e) => e.orden === marcada);

  // Sello automático al llegar al final de una etapa (opcional, solo en el dispositivo).
  const [selloSolo, setSelloSolo] = useSelloAutomaticoActivo();
  useSelloAutomatico(selloSolo && deViaje && !!sb, ruta.id, perfil.etapa, sellos, (p) => {
    avisar(tr("¡Sello conseguido!"), tr("Has llegado a {nombre}: la etapa queda sellada en tu credencial.", { nombre: p.nombre }));
  });
  async function cambiarSelloSolo() {
    if (selloSolo) {
      setSelloSolo(false);
      return;
    }
    if (await pedirPermisoUbicacion()) setSelloSolo(true);
    else if (Platform.OS === "web") {
      avisar(tr("Sin permiso de ubicación"), tr("Permite la ubicación para esta app en el navegador y vuelve a intentarlo."));
    } else {
      avisarConAjustes(
        tr("Sin permiso de ubicación"),
        tr("Permite la ubicación para esta app en los Ajustes del móvil y vuelve a intentarlo."),
        () => Linking.openSettings().catch(() => {}),
      );
    }
  }
  const kmSellados = visibles.filter((e) => sellos.includes(e.orden)).reduce((a, e) => a + e.km, 0);
  const resumen = resumenCamino({
    etapas,
    desde: perfil.etapa,
    sellos,
    fechaInicio: perfil.fechaInicio,
    diasViaje: perfil.dias,
    hoy,
  });
  const lugares = etapaHoy ? etapaHoy.etapas.flatMap((e) => lugaresDeEtapa(ruta.id, e)) : [];

  async function marcar() {
    if (!sb || !etapaHoy) return;
    setOcupado(true);
    try {
      await cambiarEtapaHoy(etapaHoy.orden);
    } catch (e) {
      avisar(tr("No se ha marcado"), e instanceof ErrorHoy ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  /** Se marcó la última etapa sin querer: fuera su sello y la etapa de hoy, si era esa. */
  async function noHeLlegado() {
    const ultima = etapas[etapas.length - 1]?.orden;
    if (!sb || ultima === undefined) return;
    try {
      if (!sesion) throw new Error();
      // También sin etapa a la vista: la de ayer sigue guardada y, sin quitarla, al llegar de verdad no se sellaría.
      if (!marcada || marcada === ultima) await cambiarEtapaHoy(null);
      if (!(await quitarSello(sb, sesion.user.id, ruta.id, ultima))) throw new Error();
      setSellos((x) => x.filter((n) => n !== ultima));
      setViajes((n) => n + 1);
    } catch (e) {
      avisar(tr("No se ha podido"), e instanceof ErrorHoy ? e.message : tr("Inténtalo de nuevo."));
    }
  }

  let antetitulo = tr("TU CAMINO");
  let titulo = resumen.terminado ? tr("Camino terminado") : tr("Prepara tu Camino");
  if (resumen.completo) {
    titulo = tr("Camino terminado");
  } else if (deViaje) {
    antetitulo = tr("DÍA {n} DE {total}", { n: diaDeViaje, total: perfil.dias });
    titulo = tr("Hoy caminas");
  } else if (perfil.fechaInicio && diasEntre(hoy, perfil.fechaInicio) > 0) {
    const faltan = diasEntre(hoy, perfil.fechaInicio);
    antetitulo = faltan === 1 ? tr("SALES MAÑANA") : tr("FALTAN {n} DÍAS", { n: faltan });
    titulo = tr("Tu primera etapa");
  }

  return (
    <Pantalla>
      {sinRed && (
        <View style={[s.tarjeta, { flexDirection: "row", gap: 8, alignItems: "center", padding: 12 }]}>
          <CloudOff size={18} color={C.sky} />
          <Text style={[t.ayuda, { flex: 1 }]}>
            {sinConexionActivo()
              ? tr("Sin conexión. Ves lo último que guardaste: tu etapa, la ruta, la Guía, tu credencial y tus quedadas.")
              : tr("Sin conexión. Activa el modo sin conexión en tu perfil para la próxima vez.")}
          </Text>
        </View>
      )}
      <AvisoMedidas />
      <Text style={[t.etiqueta, { letterSpacing: espaciado(1) }]}>{antetitulo}</Text>
      <Text style={[t.titulo, { fontSize: 26, marginBottom: 14 }]}>{titulo}</Text>

      <View style={{ marginBottom: mostrarResumenCamino(resumen) ? 22 : 0 }}>
        <LlegadaSantiago resumen={resumen} ruta={ruta.nombre} alCorregir={sb ? noHeLlegado : undefined} />
      </View>

      {(resumen.terminado || resumen.completo) && !sinRed && (
        <View style={{ marginBottom: 22 }}>
          <PrepararOtroCamino alEmpezar={() => setViajes((n) => n + 1)} />
        </View>
      )}

      {resumen.terminado ? null : deViaje && buscando ? (
        // Sin esto se vería un momento la etapa que te tocaría, no la que marcaste.
        <View style={{ ...TARJETA_DIA, minHeight: 220, justifyContent: "center", marginBottom: 22 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.textDim, textAlign: "center" }}>{tr("Cargando…")}</Text>
        </View>
      ) : etapaHoy ? (
        <View style={{ ...TARJETA_DIA, gap: 12, marginBottom: 22 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Navigation size={18} color={C.sky} />
            <Text style={{ fontFamily: F.heavy, fontSize: 13, color: C.sky, letterSpacing: espaciado(1) }}>
              {enBici
                ? tr("DÍA EN BICI {n} DE {total}", { n: etapaHoy.numero, total: tramos.length })
                : tr("ETAPA {n} DE {total}", { n: etapaHoy.numero, total: tramos.length })}
            </Text>
            {marcadaHoy ? (
              <Etiqueta fondo={C.gold} color={C.onGold}>
                {tr("Marcada hoy")}
              </Etiqueta>
            ) : (
              <View style={{ flex: 1, alignItems: "flex-end" }}>
                <FlechaPintada />
              </View>
            )}
          </View>
          <Text style={{ fontFamily: F.display, fontSize: 24, color: C.text }}>
            {etapaHoy.from} → {etapaHoy.to}
          </Text>
          <View style={{ flexDirection: "row", gap: 20 }}>
            <View>
              <Text style={{ fontFamily: F.heavy, fontSize: 22, color: C.sky }}>{formatNum(etapaHoy.km)}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.textDim }}>km</Text>
            </View>
            {recuento ? (
              <View>
                <Text style={{ fontFamily: F.heavy, fontSize: 22, color: C.sky }}>
                  {recuento.coinciden >= 50 ? "50+" : recuento.coinciden}
                </Text>
                <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.textDim }}>{tr("en tus fechas")}</Text>
              </View>
            ) : null}
            {perfil.fechaInicio && !deViaje ? (
              <View>
                <Text style={{ fontFamily: F.heavy, fontSize: 22, color: C.sky }}>{formatFecha(perfil.fechaInicio)}</Text>
                <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.textDim }}>{tr("salida")}</Text>
              </View>
            ) : null}
          </View>
          <PerfilAlturas key={etapaHoy.orden} etapas={etapaHoy.etapas} />
          {etapaHoy.lat !== null && etapaHoy.lon !== null ? (
            <TiempoEtapa lat={etapaHoy.lat} lon={etapaHoy.lon} lugar={etapaHoy.to} />
          ) : null}
          {deViaje && sb ? (
            <Boton variante="oro" onPress={() => confirmarLlegada(ruta.id, etapaHoy.orden, marcar)} disabled={ocupado || marcadaHoy}>
              {marcadaHoy ? tr("Ya estás en esta etapa") : tr("Estoy en esta etapa")}
            </Boton>
          ) : null}
          {deViaje ? (
            <EtapaEnMarcha
              dueno={dueno}
              etapa={{
                rutaId: ruta.id,
                orden: etapaHoy.orden,
                desde: etapaHoy.from,
                hasta: etapaHoy.to,
                modo: perfil.modo,
                kmEtapa: etapaHoy.km,
              }}
            />
          ) : null}
          {deViaje ? <EstoyBien etapa={{ ...etapaHoy, orden: etapaHoy.numero }} llegado={sellos.includes(etapaHoy.orden)} /> : null}
          {deViaje && sb ? null : (
            <>
              <Text style={{ fontFamily: F.body, fontSize: 13, color: C.textDim }}>
                {perfil.fechaInicio
                  ? tr("Cuando estés caminando podrás marcar tu etapa y sellar tu credencial.")
                  : tr("Pon tu fecha de salida en el perfil para ver tu día a día.")}
              </Text>
              <EmpezarHoy />
            </>
          )}
          <Pressable
            onPress={() => router.navigate("/ruta")}
            accessibilityRole="link"
            style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 36 }}
          >
            <Text style={{ fontFamily: F.heavy, fontSize: 13, color: C.text }}>{tr("Ver todas las etapas")}</Text>
            <ChevronRight size={14} color={C.text} />
          </Pressable>
        </View>
      ) : null}

      {/* Fuera del viaje: medir una caminata y avisar a casa no dependen de las fechas. */}
      {deViaje && (buscando || etapaHoy) ? null : (
        <View style={{ gap: 12, marginBottom: 22 }}>
          <EtapaEnMarcha dueno={dueno} etapa={marchaLibre(ruta.id, perfil.modo)} />
          <EstoyBien etapa={null} llegado={false} />
        </View>
      )}

      {/* Quedadas a las que vas en los próximos días */}
      {quedadas.length > 0 && (
        <View style={{ marginBottom: 22, gap: 10 }}>
          <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("Tus quedadas")}</Text>
          {quedadas.map((q) => (
            <Pressable
              key={q.id}
              onPress={() =>
                q.con_id
                  ? router.push({ pathname: "/chat/[id]", params: { id: q.con_id } })
                  : router.push({ pathname: "/grupo/[id]", params: { id: String(q.grupo_id) } })
              }
              accessibilityRole="button"
              style={({ pressed }) => [s.tarjeta, { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, backgroundColor: pressed ? C.skySoft : C.card }]}
            >
              <MapPin size={20} color={C.goldDark} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }} numberOfLines={1}>
                  {q.lugar}
                </Text>
                <Text style={t.dim} numberOfLines={1}>
                  {textoCuando(q.cuando)} · {q.con ? tr("con {usuario}", { usuario: q.con }) : q.grupo}
                </Text>
              </View>
              <ChevronRight size={16} color={C.textDim} />
            </Pressable>
          ))}
        </View>
      )}

      {/* Antes del viaje, lo social está en Descubre y Grupos: un primer paso claro. */}
      {!deViaje && !resumen.terminado && sb && (
        <View style={[s.tarjeta, { gap: 10, marginBottom: 22, borderColor: C.gold, borderWidth: 2 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} color={C.goldDark} />
            <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text }}>{tr("Tu primer paso")}</Text>
          </View>
          <Text style={t.ayuda}>
            {recuento && recuento.coinciden > 0
              ? tr("Hay peregrinos que salen en tus fechas. Elige con quién caminar o únete a un grupo.")
              : tr("Aún nadie sale en tus fechas exactas, pero ya hay gente en el Camino. Echa un vistazo o crea un grupo.")}
          </Text>
          <Boton variante="oro" icon={Sparkles} onPress={() => router.navigate("/descubre")}>
            {recuento && recuento.coinciden > 0
              ? tr("Ver quién sale en tus fechas ({n})", { n: recuento.coinciden >= 50 ? "50+" : recuento.coinciden })
              : tr("Ver peregrinos")}
          </Boton>
          <Boton variante="suave" icon={Users} onPress={() => router.navigate("/descubre?ver=grupos")}>
            {tr("Grupos de tu ruta")}
          </Boton>
          {/* Con poca gente aún en la app, lo que más ayuda es correr la voz. */}
          <Boton
            variante="texto"
            icon={Share2}
            onPress={() =>
              compartirTexto(
                perfil.fechaInicio
                  ? tr("Salgo por el {ruta} el {fecha}. ¿Te animas a caminar conmigo? Encuéntrame en Yagora:", {
                      ruta: ruta.nombre,
                      fecha: formatFecha(perfil.fechaInicio),
                    })
                  : tr("Voy a hacer el {ruta}. ¿Te animas a caminar conmigo? Encuéntrame en Yagora:", { ruta: ruta.nombre }),
              )
            }
          >
            {tr("Invita a caminar contigo")}
          </Boton>
        </View>
      )}

      {/* Quién camina cerca hoy */}
      <View style={{ marginBottom: 22, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("Cerca de ti hoy")}</Text>
          <Pressable onPress={() => router.push("/mapa")} accessibilityRole="link" style={{ minHeight: 36, justifyContent: "center" }}>
            <Text style={{ fontFamily: F.heavy, fontSize: 13, color: C.sky }}>{tr("Mapa vivo")}</Text>
          </Pressable>
        </View>
        {cerca.length > 0 ? (
          <View style={{ flexDirection: "row", gap: 10 }}>
            {cerca.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => router.push({ pathname: "/chat/[id]", params: { id: p.id } })}
                accessibilityRole="button"
                accessibilityLabel={tr("Escribir a {usuario}", { usuario: p.usuario })}
                style={({ pressed }) => [s.tarjeta, { flex: 1, alignItems: "center", gap: 6, padding: 12, backgroundColor: pressed ? C.skySoft : C.card }]}
              >
                {fotosCerca[p.id] ? (
                  <Image source={{ uri: fotosCerca[p.id] }} style={{ width: 48, height: 48, borderRadius: 24 }} />
                ) : (
                  <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: p.es_bot ? C.goldFuerte : C.skySoft, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontFamily: F.heavy, fontSize: 18, color: p.es_bot ? C.blanco : C.skyDark }}>{p.usuario[0]?.toUpperCase()}</Text>
                  </View>
                )}
                <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 13, color: C.text }}>
                  {p.usuario}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={[s.tarjeta, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
            <Users size={20} color={C.sky} />
            <Text style={[t.ayuda, { flex: 1, fontSize: 13 }]}>
              {deViaje
                ? marcada === null
                  ? tr("Marca tu etapa y verás aquí a tus conexiones que estén a una etapa o menos de ti.")
                  : tr("Hoy no tienes conexiones a una etapa o menos de ti.")
                : tr("Cuando estés caminando, aquí verás quién va a tu lado ese día.")}
            </Text>
          </View>
        )}
        {anonimos > 0 && (
          <Text style={[t.ayuda, { fontSize: 13 }]}>
            {tr("Hoy hay unos {n} peregrinos en tu etapa y las de al lado. No se dice quiénes son.", {
              n: anonimos >= 50 ? "50+" : anonimos,
            })}
          </Text>
        )}
      </View>

      {/* Mapa del tramo */}
      <View style={{ marginBottom: 22, gap: 10 }}>
        <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("Tu tramo")}</Text>
        <MapaRuta rutaId={ruta.id} desde={perfil.etapa} modo={perfil.modo} destacada={etapaHoy?.orden ?? null} alto={200} />
      </View>

      {/* Lo que hay que ver hoy (de la Guía) */}
      {lugares.length > 0 ? (
        <View style={{ marginBottom: 22, gap: 10 }}>
          <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("En el camino de hoy")}</Text>
          {lugares.map((l) => (
            <View key={l.id} style={[s.tarjeta, { flexDirection: "row", gap: 12, alignItems: "flex-start" }]}>
              <MapPin size={18} color={C.sky} style={{ marginTop: 2 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 14.5, color: C.text }}>{l.nombre}</Text>
                <Text style={t.ayuda}>{l.descripcion}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {/* Credencial con sellos */}
      <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("Tu credencial")}</Text>
        <View style={[s.tarjeta, { gap: 12 }]}>
          <Text style={[t.dim, { fontSize: 13 }]}>
            {enBici
              ? tr("{n} de {total} días · {km} km", {
                  n: tramos.filter(selladoTramo).length,
                  total: tramos.length,
                  km: formatNum(kmSellados, 0),
                })
              : tr("{n} de {total} etapas · {km} km", {
                  n: tramos.filter(selladoTramo).length,
                  total: tramos.length,
                  km: formatNum(kmSellados, 0),
                })}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {tramos.map((e, i) => {
              const sellada = selladoTramo(e);
              return (
                <View
                  key={e.orden}
                  accessibilityLabel={
                    sellada
                      ? tr("{etapa}: sellada", { etapa: `${e.from} → ${e.to}` })
                      : tr("{etapa}: sin sellar", { etapa: `${e.from} → ${e.to}` })
                  }
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    borderWidth: 2,
                    borderStyle: sellada ? "solid" : "dashed",
                    borderColor: sellada ? C.goldDark : C.line,
                    backgroundColor: sellada ? C.goldSoft : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: [{ rotate: sellada ? `${((i * 37) % 17) - 8}deg` : "0deg" }],
                  }}
                >
                  <Text style={{ fontFamily: F.heavy, fontSize: 13, color: sellada ? C.goldDark : C.textDim }}>{e.numero}</Text>
                </View>
              );
            })}
          </View>
          <Text style={[t.ayuda, { fontSize: 13 }]}>
            {sb
              ? enBici
                ? tr("Al marcar dónde acabas el día se sellan también las etapas que has pasado. Solo tú ves tu credencial.")
                : tr("Cada vez que marcas tu etapa queda sellada. Solo tú ves tu credencial.")
              : tr("Los sellos se guardan cuando entras con tu cuenta.")}
          </Text>
          {sb && selloAutomaticoDisponible && (
            <OpcionCard
              titulo={tr("Sellar sola al llegar")}
              descripcion={
                selloSolo
                  ? tr("Con la app abierta, al llegar al final de una etapa se sella sola. Tu ubicación no sale del móvil: solo se guarda el número de etapa.")
                  : tr("Actívalo y, con la app abierta, la etapa se sellará sola al llegar a su final.")
              }
              active={selloSolo}
              onPress={cambiarSelloSolo}
            />
          )}
        </View>
      </View>
      <TusCaminos version={viajes} />
      <View style={{ marginTop: 22 }}>
        <InvitarAmigos />
      </View>
    </Pantalla>
  );
}
