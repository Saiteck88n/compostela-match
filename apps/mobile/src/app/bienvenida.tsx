import {
  ALOJAMIENTOS,
  BUSCAS,
  C,
  DIAS_MAX,
  DIAS_MIN,
  EDAD_MAXIMA,
  EDAD_MINIMA,
  GENEROS,
  IDIOMAS,
  MADRUGARES,
  MAX_DESCRIPCION,
  MAX_ORIGEN,
  MAX_USUARIO,
  MOTIVOS,
  NOCHES,
  PARADAS,
  PARADAS_LABEL,
  PASOS,
  PERFIL_VACIO,
  RITMO_KMDIA,
  RITMO_LABEL,
  RITMOS,
  RUTAS,
  SOCIABILIDADES,
  diasEstimados,
  etapasDeRuta,
  faltasPaso,
  normalizarPerfil,
  rutaPorId,
  type PerfilUsuario,
} from "@compostela/core";
import { router } from "expo-router";
import { Bike, Camera, ChevronLeft, ChevronRight, Footprints, Image as ImageIcon } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import { CampoDias, CampoFecha, CampoNumero } from "@/components/campos";
import { Pantalla } from "@/components/Pantalla";
import {
  Boton,
  Campo,
  Chip,
  Fila,
  ICONO_PARADA,
  OpcionCard,
  Pregunta,
  Selector,
} from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { elegirFoto } from "@/lib/foto";
import { usePerfil } from "@/lib/perfil-store";

/** Asistente de bienvenida en 4 pasos. Al terminar guarda el perfil y entra. */
export default function Bienvenida() {
  const { guardar } = usePerfil();
  const [paso, setPaso] = useState(0);
  const [p, setP] = useState<PerfilUsuario>(PERFIL_VACIO);
  const [errorFoto, setErrorFoto] = useState("");
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState("");

  function set<K extends keyof PerfilUsuario>(k: K, v: PerfilUsuario[K]) {
    setP((prev) => ({ ...prev, [k]: v }));
  }

  function alternar<T>(lista: T[], v: T): T[] {
    return lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v];
  }

  async function foto(origen: "galeria" | "camara") {
    setErrorFoto("");
    setCargandoFoto(true);
    const r = await elegirFoto(origen);
    setCargandoFoto(false);
    if (r.ok) set("foto", r.dataUrl);
    else if (!r.cancelada) setErrorFoto(r.error);
  }

  function cambiarRuta(rutaId: string) {
    // Al cambiar de ruta, la etapa anterior ya no vale.
    const primera = etapasDeRuta(rutaId)[0];
    setP((prev) => ({ ...prev, rutaId, etapa: primera ? primera.id : 1 }));
  }

  const faltas = faltasPaso(paso, p);
  const puedeSeguir = faltas.length === 0;
  const ultimo = paso === PASOS.length - 1;
  const ruta = rutaPorId(p.rutaId);
  const etapas = etapasDeRuta(p.rutaId);

  async function siguiente() {
    if (!puedeSeguir) return;
    if (!ultimo) {
      setPaso(paso + 1);
      return;
    }
    if (await guardar(normalizarPerfil(p))) {
      router.replace("/perfil");
    } else {
      setErrorGuardado("No se ha podido guardar el perfil en este móvil. Inténtalo de nuevo.");
    }
  }

  const pie = (
    <View>
      {faltas.length > 0 && (
        <Text style={[t.ayuda, { marginBottom: 8 }]}>Falta {faltas.join(" y ")}.</Text>
      )}
      {errorGuardado ? (
        <Text style={[t.ayuda, { color: C.coral, marginBottom: 8 }]}>{errorGuardado}</Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: 12 }}>
        {paso > 0 && (
          <Boton variante="suave" icon={ChevronLeft} onPress={() => setPaso(paso - 1)}>
            Atrás
          </Boton>
        )}
        <Boton
          variante={ultimo ? "oro" : "oscuro"}
          iconDerecha={ChevronRight}
          onPress={siguiente}
          disabled={!puedeSeguir}
          style={{ flex: 1 }}
        >
          {ultimo ? "Empezar el Camino" : "Siguiente"}
        </Boton>
      </View>
    </View>
  );

  return (
    <Pantalla pie={pie}>
      {/* Progreso: cuántos pasos quedan y en cuál estás. */}
      <View style={{ marginBottom: 24 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <Text style={{ fontFamily: F.display, fontSize: 20, color: C.text }}>{PASOS[paso]}</Text>
          <Text style={t.dim}>
            Paso {paso + 1} de {PASOS.length}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }} accessibilityLabel={`Paso ${paso + 1} de ${PASOS.length}`}>
          {PASOS.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= paso ? C.gold : C.line }} />
          ))}
        </View>
      </View>

      <View style={{ gap: 24 }}>
        {paso === 0 && (
          <>
            <Pregunta
              titulo="Tu foto"
              ayuda="Obligatoria. En una app de conocer gente, un perfil sin cara no genera confianza."
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                <View
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 42,
                    overflow: "hidden",
                    backgroundColor: C.cardSoft,
                    borderWidth: 2,
                    borderStyle: "dashed",
                    borderColor: p.foto ? "transparent" : C.line,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {cargandoFoto ? (
                    <ActivityIndicator color={C.sky} />
                  ) : p.foto ? (
                    <Image
                      source={{ uri: p.foto }}
                      style={{ width: "100%", height: "100%" }}
                      accessibilityLabel="Tu foto de perfil"
                    />
                  ) : (
                    <Camera size={26} color={C.textDim} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 8 }}>
                  <Boton icon={ImageIcon} onPress={() => foto("galeria")} disabled={cargandoFoto}>
                    {p.foto ? "Cambiar foto" : "Elegir foto"}
                  </Boton>
                  <Boton variante="suave" icon={Camera} onPress={() => foto("camara")} disabled={cargandoFoto}>
                    Hacer foto
                  </Boton>
                </View>
              </View>
              <Text style={[t.ayuda, { marginTop: 8 }]}>
                Se recorta cuadrada, se reduce y se le quitan los datos de ubicación.
              </Text>
              {errorFoto ? <Text style={[t.ayuda, { color: C.coral, marginTop: 8 }]}>{errorFoto}</Text> : null}
            </Pregunta>

            <Pregunta titulo="Nombre de usuario" ayuda="Es lo que verán los demás. No hace falta tu nombre real.">
              <Campo
                value={p.usuario}
                onChangeText={(v) => set("usuario", v)}
                placeholder="Ej: peregrino_del_norte"
                maxLength={MAX_USUARIO}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Nombre de usuario"
              />
            </Pregunta>

            <View style={{ flexDirection: "row", gap: 16 }}>
              <View style={{ gap: 6 }}>
                <Text style={t.etiqueta}>EDAD</Text>
                <CampoNumero
                  valor={p.edad}
                  min={EDAD_MINIMA}
                  max={EDAD_MAXIMA}
                  onCambio={(n) => set("edad", n)}
                  etiqueta="edad"
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={t.etiqueta}>DE DÓNDE ERES</Text>
                <Campo
                  value={p.origen}
                  onChangeText={(v) => set("origen", v)}
                  placeholder="Opcional"
                  maxLength={MAX_ORIGEN}
                  accessibilityLabel="De dónde eres"
                />
              </View>
            </View>
            <Text style={[t.ayuda, { marginTop: -12 }]}>Solo para mayores de {EDAD_MINIMA} años.</Text>

            <Pregunta titulo="Género">
              <Fila>
                {GENEROS.map((g) => (
                  <Chip key={g.k} active={p.genero === g.k} onPress={() => set("genero", g.k)}>
                    {g.l}
                  </Chip>
                ))}
              </Fila>
            </Pregunta>

            <Pregunta titulo="Idiomas" ayuda="Los que hablas lo bastante para charlar caminando.">
              <Fila>
                {IDIOMAS.map((i) => (
                  <Chip
                    key={i.k}
                    active={p.idiomas.includes(i.k)}
                    onPress={() => set("idiomas", alternar(p.idiomas, i.k))}
                  >
                    {i.l}
                  </Chip>
                ))}
              </Fila>
            </Pregunta>
          </>
        )}

        {paso === 1 && (
          <>
            <Pregunta
              titulo="Qué ruta vas a hacer"
              ayuda="Es lo que más pesa al buscarte compañía: en rutas distintas no os cruzáis."
            >
              <View style={{ gap: 8 }}>
                {RUTAS.map((r) => (
                  <OpcionCard
                    key={r.id}
                    titulo={`${r.nombre} · ~${r.km} km`}
                    descripcion={r.descripcion}
                    active={p.rutaId === r.id}
                    onPress={() => cambiarRuta(r.id)}
                  />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo="¿A pie o en bici?">
              <Fila>
                <Chip icon={Footprints} active={p.modo === "pie"} onPress={() => set("modo", "pie")}>
                  A pie
                </Chip>
                <Chip icon={Bike} active={p.modo === "bici"} onPress={() => set("modo", "bici")}>
                  Bicicleta
                </Chip>
              </Fila>
            </Pregunta>

            <Pregunta titulo="Tu ritmo">
              <Fila>
                {RITMOS.map((r) => (
                  <Chip key={r} active={p.ritmo === r} onPress={() => set("ritmo", r)}>
                    {RITMO_LABEL[r]}
                  </Chip>
                ))}
              </Fila>
              <Text style={[t.ayuda, { fontSize: 13, marginTop: 10 }]}>
                ~{RITMO_KMDIA[p.ritmo]} km/día · {ruta.nombre} completo en{" "}
                <Text style={{ color: C.goldDark, fontFamily: F.heavy }}>
                  {diasEstimados(p.ritmo, ruta.km)} días
                </Text>
              </Text>
            </Pregunta>

            <Pregunta titulo="Cuándo empiezas">
              <CampoFecha valor={p.fechaInicio} onCambio={(v) => set("fechaInicio", v)} />
            </Pregunta>

            <Pregunta titulo="Días disponibles">
              <CampoDias valor={p.dias} min={DIAS_MIN} max={DIAS_MAX} onCambio={(n) => set("dias", n)} />
            </Pregunta>

            <Pregunta titulo="Dónde empiezas">
              {etapas.length > 0 ? (
                <Selector
                  titulo="Dónde empiezas"
                  valor={p.etapa}
                  opciones={etapas.map((s) => ({ valor: s.id, etiqueta: s.from }))}
                  onCambio={(v) => set("etapa", v)}
                />
              ) : (
                <Text style={[t.ayuda, { backgroundColor: C.cardSoft, borderRadius: 16, padding: 14 }]}>
                  Todavía no tenemos las etapas de esta ruta cargadas. Empezarás en{" "}
                  <Text style={{ fontFamily: F.heavy }}>{ruta.desde}</Text>, su punto de partida habitual.
                </Text>
              )}
            </Pregunta>

            <Pregunta titulo="Dónde prefieres dormir">
              <Fila>
                {ALOJAMIENTOS.map((a) => (
                  <Chip key={a.k} active={p.alojamiento === a.k} onPress={() => set("alojamiento", a.k)}>
                    {a.l}
                  </Chip>
                ))}
              </Fila>
            </Pregunta>
          </>
        )}

        {paso === 2 && (
          <>
            <Pregunta titulo="¿Por qué haces el Camino?">
              <Fila>
                {MOTIVOS.map((m) => (
                  <Chip key={m.k} active={p.motivo === m.k} onPress={() => set("motivo", m.k)}>
                    {m.l}
                  </Chip>
                ))}
              </Fila>
            </Pregunta>

            <Pregunta titulo="Caminando, ¿eres de hablar?">
              <View style={{ gap: 8 }}>
                {SOCIABILIDADES.map((o) => (
                  <OpcionCard key={o.k} titulo={o.l} descripcion={o.d} active={p.sociabilidad === o.k} onPress={() => set("sociabilidad", o.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo="¿A qué hora arrancas?">
              <View style={{ gap: 8 }}>
                {MADRUGARES.map((o) => (
                  <OpcionCard key={o.k} titulo={o.l} descripcion={o.d} active={p.madrugar === o.k} onPress={() => set("madrugar", o.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo="Al terminar la etapa">
              <View style={{ gap: 8 }}>
                {NOCHES.map((o) => (
                  <OpcionCard key={o.k} titulo={o.l} descripcion={o.d} active={p.noche === o.k} onPress={() => set("noche", o.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo="Cuéntate en dos líneas" ayuda="Lo que leerá la gente antes de decidir si camina contigo.">
              <Campo
                value={p.descripcion}
                onChangeText={(v) => set("descripcion", v.slice(0, MAX_DESCRIPCION))}
                multiline
                maxLength={MAX_DESCRIPCION}
                placeholder="Ej: Tercera vez en el Camino. Salgo temprano, paro a comer donde huela bien y me gusta llegar sin prisa."
                accessibilityLabel="Descripción"
              />
              <Text style={[t.ayuda, { textAlign: "right", marginTop: 4, fontSize: 11.5 }]}>
                {p.descripcion.length}/{MAX_DESCRIPCION}
              </Text>
            </Pregunta>
          </>
        )}

        {paso === 3 && (
          <>
            <Pregunta titulo="¿Qué buscas?">
              <View style={{ gap: 8 }}>
                {BUSCAS.map((b) => (
                  <OpcionCard key={b.k} titulo={b.l} descripcion={b.d} active={p.busca === b.k} onPress={() => set("busca", b.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta
              titulo="Tus paradas favoritas"
              ayuda="Elige al menos una. Se usa para emparejarte con gente que para donde tú."
            >
              <Fila>
                {PARADAS.map((k) => (
                  <Chip
                    key={k}
                    icon={ICONO_PARADA[k]}
                    active={p.paradas.includes(k)}
                    onPress={() => set("paradas", alternar(p.paradas, k))}
                  >
                    {PARADAS_LABEL[k]}
                  </Chip>
                ))}
              </Fila>
            </Pregunta>

            <Text style={[t.ayuda, { backgroundColor: C.cardSoft, borderRadius: 16, padding: 14 }]}>
              Tu perfil se guarda solo en este móvil por ahora. Cuando la app tenga cuentas de
              usuario, viajará contigo a cualquier dispositivo.
            </Text>
          </>
        )}
      </View>
    </Pantalla>
  );
}
