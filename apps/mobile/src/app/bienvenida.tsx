import {
  ALOJAMIENTOS,
  BUSCAS,
  C,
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
  URL_NORMAS,
  URL_PRIVACIDAD,
  URL_TERMINOS,
  RITMO_LABEL,
  RITMOS,
  RUTAS,
  SOCIABILIDADES,
  diasEstimados,
  kmAlDia,
  kmDesde,
  opcionesSalida,
  etapasDeRuta,
  faltasPaso,
  motivoEsSensible,
  enumerar,
  nacimientoMaximo,
  normalizarPerfil,
  rutaPorId,
  type PerfilUsuario,
  tr,
} from "@compostela/core";
import { Redirect } from "expo-router";
import { Bike, Camera, ChevronLeft, ChevronRight, Footprints, Image as ImageIcon } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Linking, Text, View } from "react-native";
import { AvisoCompostela } from "@/components/AvisoCompostela";
import { CampoDias, CampoFecha } from "@/components/campos";
import { FechaSalida } from "@/components/FechaSalida";
import { Pantalla } from "@/components/Pantalla";
import { SelectorIdioma } from "@/components/SelectorIdioma";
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
import { limpiarBorradores, useBorrador } from "@/lib/borrador";
import { usePerfil } from "@/lib/perfil-store";

const ultimo = (paso: number) => paso === PASOS.length - 1;

/** Asistente de bienvenida en 4 pasos. Al terminar guarda el perfil y entra. */
export default function Bienvenida() {
  const { guardar, modo, sesion, perfil } = usePerfil();
  // Lo rellenado sobrevive a cambiar el idioma (que vuelve a pintar la app).
  const [aceptaSensible, setAceptaSensible] = useBorrador("bienvenida.sensible", false);
  const [aceptaLegal, setAceptaLegal] = useBorrador("bienvenida.legal", false);
  const [guardando, setGuardando] = useState(false);
  const [paso, setPaso] = useBorrador("bienvenida.paso", 0);
  const [p, setP] = useBorrador<PerfilUsuario>("bienvenida.perfil", PERFIL_VACIO);
  const [errorFoto, setErrorFoto] = useState("");
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState("");

  // Sin sesión (modo servidor) o con perfil ya creado, este asistente no toca.
  if ((modo === "servidor" && !sesion) || perfil) return <Redirect href="/" />;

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
    setP((prev) => ({ ...prev, rutaId, etapa: primera ? primera.orden : 1 }));
  }

  const faltas = faltasPaso(paso, p);
  // Dato de categoría especial (RGPD art. 9): pedimos consentimiento expreso.
  if (paso === 2 && motivoEsSensible(p.motivo) && !aceptaSensible) {
    faltas.push(tr("tu consentimiento para guardar el motivo religioso"));
  }
  if (ultimo(paso) && modo === "servidor" && !aceptaLegal) {
    faltas.push(tr("aceptar los términos y la privacidad"));
  }
  const puedeSeguir = faltas.length === 0;
  const esUltimo = ultimo(paso);
  const ruta = rutaPorId(p.rutaId);
  const etapas = etapasDeRuta(p.rutaId);

  async function siguiente() {
    if (!puedeSeguir) return;
    if (!esUltimo) {
      setPaso(paso + 1);
      return;
    }
    setGuardando(true);
    setErrorGuardado("");
    const r = await guardar(normalizarPerfil(p), { aceptaLegal, aceptaSensible });
    setGuardando(false);
    // Si va bien, el perfil ya existe y la redirección de arriba nos lleva a la app.
    if (!r.ok) setErrorGuardado(r.error);
    else limpiarBorradores();
  }

  const pie = (
    <View>
      {faltas.length > 0 && (
        <Text style={[t.ayuda, { marginBottom: 8 }]}>{tr("Falta {lista}.", { lista: enumerar(faltas) })}</Text>
      )}
      {errorGuardado ? (
        <Text style={[t.ayuda, { color: C.coral, marginBottom: 8 }]}>{errorGuardado}</Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: 12 }}>
        {paso > 0 && (
          <Boton variante="suave" icon={ChevronLeft} onPress={() => setPaso(paso - 1)}>
            {tr("Atrás")}
          </Boton>
        )}
        <Boton
          variante="oro"
          iconDerecha={ChevronRight}
          onPress={siguiente}
          disabled={!puedeSeguir || guardando}
          style={{ flex: 1 }}
        >
          {guardando ? tr("Guardando…") : esUltimo ? tr("Empezar el Camino") : tr("Siguiente")}
        </Boton>
      </View>
    </View>
  );

  return (
    <Pantalla pie={pie} arribaAlCambiar={paso}>
      <SelectorIdioma />
      {/* Progreso: cuántos pasos quedan y en cuál estás. */}
      <View style={{ marginBottom: 24 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <Text style={{ fontFamily: F.display, fontSize: 20, color: C.text }}>{PASOS[paso].titulo}</Text>
          <Text style={t.dim}>
            {tr("Paso {paso1} de {length}", { paso1: paso + 1, length: PASOS.length })}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }} accessibilityLabel={tr("Paso {paso1} de {length}", { paso1: paso + 1, length: PASOS.length })}>
          {PASOS.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= paso ? C.gold : C.line }} />
          ))}
        </View>
      </View>

      <View style={{ gap: 24 }}>
        {paso === 0 && (
          <>
            <Pregunta
              titulo={tr("Tu foto")}
              ayuda={tr("Obligatoria. En una app de conocer gente, un perfil sin cara no genera confianza.")}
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
                      accessibilityLabel={tr("Tu foto de perfil")}
                    />
                  ) : (
                    <Camera size={26} color={C.textDim} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 8 }}>
                  <Boton icon={ImageIcon} onPress={() => foto("galeria")} disabled={cargandoFoto}>
                    {p.foto ? tr("Cambiar foto") : tr("Elegir foto")}
                  </Boton>
                  <Boton variante="suave" icon={Camera} onPress={() => foto("camara")} disabled={cargandoFoto}>
                    {tr("Hacer foto")}
                  </Boton>
                </View>
              </View>
              <Text style={[t.ayuda, { marginTop: 8 }]}>
                {tr("Se recorta cuadrada, se reduce y se le quitan los datos de ubicación.")}{" "}
                {tr("Sin desnudos ni imágenes sexuales o violentas: se quitan y puedes perder la cuenta.")}
              </Text>
              {errorFoto ? <Text style={[t.ayuda, { color: C.coral, marginTop: 8 }]}>{errorFoto}</Text> : null}
            </Pregunta>

            <Pregunta titulo={tr("Nombre de usuario")} ayuda={`${tr("Tu nombre o apodo, como quieras que te llamen en el Camino. Puede llevar espacios y tildes.")} ${tr("Elígelo bien: después no se puede cambiar.")}`}>
              <Campo
                value={p.usuario}
                onChangeText={(v) => set("usuario", v)}
                placeholder={tr("Ej: José Luis")}
                maxLength={MAX_USUARIO}
                autoCorrect={false}
                accessibilityLabel={tr("Nombre de usuario")}
              />
            </Pregunta>

            <Pregunta
              titulo={tr("Fecha de nacimiento")}
              ayuda={tr("Solo para mayores de {EDAD_MINIMA} años. Antes de conectar, los demás ven tu tramo de edad (p. ej. 26-35); al conectar, tu edad. Nunca tu fecha de nacimiento.", { EDAD_MINIMA })}
            >
              <CampoFecha
                valor={p.fechaNacimiento}
                onCambio={(v) => set("fechaNacimiento", v)}
                etiqueta={tr("Fecha de nacimiento")}
                minimo={`${new Date().getFullYear() - EDAD_MAXIMA}-01-01`}
                maximo={nacimientoMaximo()}
              />
            </Pregunta>

            <Pregunta titulo={tr("De dónde eres")}>
              <Campo
                value={p.origen}
                onChangeText={(v) => set("origen", v)}
                placeholder={tr("Opcional. Nunca se muestra a otros peregrinos.")}
                maxLength={MAX_ORIGEN}
                accessibilityLabel={tr("De dónde eres")}
              />
            </Pregunta>

            <Pregunta titulo={tr("Género")}>
              <Fila>
                {GENEROS.map((g) => (
                  <Chip key={g.k} active={p.genero === g.k} onPress={() => set("genero", g.k)}>
                    {g.l}
                  </Chip>
                ))}
              </Fila>
            </Pregunta>

            <Pregunta titulo={tr("Idiomas")} ayuda={tr("Los que hablas lo bastante para charlar caminando.")}>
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
              titulo={tr("Qué ruta vas a hacer")}
              ayuda={tr("Es lo que más pesa al buscarte compañía: en rutas distintas no os cruzáis.")}
            >
              <View style={{ gap: 8 }}>
                {RUTAS.map((r) => (
                  <OpcionCard
                    key={r.id}
                    titulo={tr("{nombre} · ~{km} km", { nombre: r.nombre, km: r.km })}
                    descripcion={r.descripcion}
                    active={p.rutaId === r.id}
                    onPress={() => cambiarRuta(r.id)}
                  />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo={tr("Dónde empiezas")}>
              {etapas.length > 0 ? (
                <Selector
                  titulo={tr("Dónde empiezas")}
                  valor={p.etapa}
                  opciones={opcionesSalida(p.rutaId)}
                  onCambio={(v) => set("etapa", v)}
                />
              ) : (
                <Text style={[t.ayuda, { backgroundColor: C.cardSoft, borderRadius: 16, padding: 14 }]}>
                  {tr("Todavía no tenemos las etapas de esta ruta cargadas. Empezarás en {desde}, su punto de partida habitual.", { desde: ruta.desde })}
                </Text>
              )}
            </Pregunta>

            <Pregunta titulo={tr("¿A pie o en bici?")}>
              <Fila>
                <Chip icon={Footprints} active={p.modo === "pie"} onPress={() => set("modo", "pie")}>
                  {tr("A pie")}
                </Chip>
                <Chip icon={Bike} active={p.modo === "bici"} onPress={() => set("modo", "bici")}>
                  {tr("Bicicleta")}
                </Chip>
              </Fila>
            </Pregunta>

            <AvisoCompostela rutaId={p.rutaId} etapa={p.etapa} modo={p.modo} onEmpezarEn={(v) => set("etapa", v)} />

            <Pregunta titulo={tr("Tu ritmo")}>
              <Fila>
                {RITMOS.map((r) => (
                  <Chip key={r} active={p.ritmo === r} onPress={() => set("ritmo", r)}>
                    {RITMO_LABEL[r]}
                  </Chip>
                ))}
              </Fila>
              <Text style={[t.ayuda, { fontSize: 13, marginTop: 10 }]}>
                {tr("~{km} km/día · harías tu Camino en", { km: kmAlDia(p.ritmo, p.modo) })}{" "}
                <Text style={{ color: C.goldDark, fontFamily: F.heavy }}>
                  {tr("{n} días", { n: diasEstimados(p.ritmo, kmDesde(ruta.id, p.etapa), p.modo) })}
                </Text>
              </Text>
            </Pregunta>

            <Pregunta titulo={tr("Cuándo empiezas")}>
              <FechaSalida valor={p.fechaInicio} onCambio={(v) => set("fechaInicio", v)} />
            </Pregunta>

            <Pregunta titulo={tr("Días disponibles")}>
              <CampoDias valor={p.dias} sugerido={diasEstimados(p.ritmo, kmDesde(ruta.id, p.etapa), p.modo)} onCambio={(n) => set("dias", n)} />
            </Pregunta>

            <Pregunta titulo={tr("Dónde prefieres dormir")}>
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
            <Pregunta titulo={tr("¿Por qué haces el Camino?")}>
              <Fila>
                {MOTIVOS.map((m) => (
                  <Chip key={m.k} active={p.motivo === m.k} onPress={() => set("motivo", m.k)}>
                    {m.l}
                  </Chip>
                ))}
              </Fila>
              {motivoEsSensible(p.motivo) && (
                <View style={{ marginTop: 12 }}>
                  <OpcionCard
                    titulo={tr("Acepto que se guarde este dato")}
                    descripcion={tr("Las creencias religiosas son un dato especialmente protegido. Solo lo usamos para emparejarte, nunca se muestra a otros peregrinos y puedes retirarlo cuando quieras.")}
                    active={aceptaSensible}
                    onPress={() => setAceptaSensible((a) => !a)}
                  />
                </View>
              )}
            </Pregunta>

            <Pregunta titulo={tr("Caminando, ¿eres de hablar?")}>
              <View style={{ gap: 8 }}>
                {SOCIABILIDADES.map((o) => (
                  <OpcionCard key={o.k} titulo={o.l} descripcion={o.d} active={p.sociabilidad === o.k} onPress={() => set("sociabilidad", o.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo={tr("¿A qué hora arrancas?")}>
              <View style={{ gap: 8 }}>
                {MADRUGARES.map((o) => (
                  <OpcionCard key={o.k} titulo={o.l} descripcion={o.d} active={p.madrugar === o.k} onPress={() => set("madrugar", o.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo={tr("Al terminar la etapa")}>
              <View style={{ gap: 8 }}>
                {NOCHES.map((o) => (
                  <OpcionCard key={o.k} titulo={o.l} descripcion={o.d} active={p.noche === o.k} onPress={() => set("noche", o.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta titulo={tr("Cuéntate en dos líneas")} ayuda={tr("Opcional. Lo que leerá la gente antes de decidir si camina contigo.")}>
              <Campo
                value={p.descripcion}
                onChangeText={(v) => set("descripcion", v.slice(0, MAX_DESCRIPCION))}
                multiline
                maxLength={MAX_DESCRIPCION}
                placeholder={tr("Ej: Tercera vez en el Camino. Salgo temprano, paro a comer donde huela bien y me gusta llegar sin prisa.")}
                accessibilityLabel={tr("Descripción")}
              />
              <Text style={[t.ayuda, { textAlign: "right", marginTop: 4, fontSize: 13 }]}>
                {p.descripcion.length}/{MAX_DESCRIPCION}
              </Text>
            </Pregunta>
          </>
        )}

        {paso === 3 && (
          <>
            <Pregunta titulo={tr("¿Qué buscas?")}>
              <View style={{ gap: 8 }}>
                {BUSCAS.map((b) => (
                  <OpcionCard key={b.k} titulo={b.l} descripcion={b.d} active={p.busca === b.k} onPress={() => set("busca", b.k)} />
                ))}
              </View>
            </Pregunta>

            <Pregunta
              titulo={tr("Tus paradas favoritas")}
              ayuda={tr("Opcional. Se usa para emparejarte con gente que para donde tú.")}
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

            {modo === "servidor" ? (
              <View style={{ gap: 8 }}>
              <OpcionCard
                titulo={tr("Acepto las normas de la comunidad, los términos y la privacidad")}
                descripcion={tr("Tus datos se guardan en servidores de la Unión Europea. Otros peregrinos ven tu nombre de usuario, tramo de edad (la edad exacta, solo tus conexiones), foto, descripción, idiomas, ruta, si vas a pie o en bici, tu ritmo, tus paradas favoritas, qué buscas y la semana en que sales. Nunca ven tu email, de dónde eres, tu motivo ni el día exacto. Puedes descargar o borrar todo desde tu perfil.")}
                active={aceptaLegal}
                onPress={() => setAceptaLegal((a) => !a)}
              />
              <Boton variante="texto" onPress={() => Linking.openURL(URL_NORMAS).catch(() => {})}>
                {tr("Leer las normas de la comunidad")}
              </Boton>
              <Boton variante="texto" onPress={() => Linking.openURL(URL_TERMINOS).catch(() => {})}>
                {tr("Leer los términos de uso")}
              </Boton>
              <Boton variante="texto" onPress={() => Linking.openURL(URL_PRIVACIDAD).catch(() => {})}>
                {tr("Leer la política de privacidad")}
              </Boton>
              </View>
            ) : (
              <Text style={[t.ayuda, { backgroundColor: C.cardSoft, borderRadius: 16, padding: 14 }]}>
                {tr("Tu perfil se guarda solo en este móvil. Cuando la app tenga cuentas de usuario, viajará contigo a cualquier dispositivo.")}
              </Text>
            )}
          </>
        )}
      </View>
    </Pantalla>
  );
}
