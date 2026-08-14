"use client";

import {
  Bike,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Church,
  Coffee,
  Footprints,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Chip } from "@/components/ui";
import {
  RITMO_KMDIA,
  RITMO_LABEL,
  RITMOS,
  RUTAS,
  diasEstimados,
  etapasDeRuta,
  rutaPorId,
} from "@/lib/data";
import {
  ALOJAMIENTOS,
  BUSCAS,
  EDAD_MAXIMA,
  EDAD_MINIMA,
  GENEROS,
  IDIOMAS,
  MADRUGARES,
  MAX_DESCRIPCION,
  MOTIVOS,
  NOCHES,
  PERFIL_VACIO,
  SOCIABILIDADES,
  fotoDesdeArchivo,
  guardarPerfil,
} from "@/lib/perfil";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { Parada, PerfilUsuario } from "@/lib/types";

const PARADAS: { k: Parada; l: string; i: LucideIcon }[] = [
  { k: "comer", l: "Comer", i: Utensils },
  { k: "beber", l: "Café / bar", i: Coffee },
  { k: "fotos", l: "Miradores", i: Camera },
  { k: "historia", l: "Historia", i: Church },
];

const MIN_USUARIO = 3;
const MIN_DESCRIPCION = 20;

const PASOS = ["Quién eres", "Cómo caminas", "Cómo eres", "Qué buscas"];

// ---------- Piezas ----------

function Pregunta({
  titulo,
  ayuda,
  children,
}: {
  titulo: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p
        style={{
          ...fontBody,
          fontSize: 12,
          color: C.sky,
          fontWeight: 800,
          letterSpacing: 0.5,
          textTransform: "uppercase",
        }}
      >
        {titulo}
      </p>
      {ayuda && (
        <p style={{ ...fontBody, fontSize: 12.5, color: C.textDim, marginTop: 2 }}>
          {ayuda}
        </p>
      )}
      <div className="mt-3">{children}</div>
    </div>
  );
}

/** Opción de una sola elección, con título y explicación. */
function OpcionCard({
  titulo,
  descripcion,
  active,
  onClick,
}: {
  titulo: string;
  descripcion: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left px-4 py-3 rounded-2xl flex items-center gap-3"
      style={{
        border: `1.5px solid ${active ? C.sky : C.line}`,
        background: active ? C.skySoft : C.card,
      }}
    >
      <span
        className="flex items-center justify-center rounded-full shrink-0"
        style={{
          width: 22,
          height: 22,
          border: `1.5px solid ${active ? C.sky : C.line}`,
          background: active ? C.sky : "transparent",
        }}
      >
        {active && <Check size={13} color={C.gold} />}
      </span>
      <span className="min-w-0">
        <span
          className="block"
          style={{
            ...fontBody,
            fontSize: 14,
            fontWeight: 800,
            color: active ? C.skyDark : C.text,
          }}
        >
          {titulo}
        </span>
        <span
          className="block"
          style={{ ...fontBody, fontSize: 12.5, color: C.textDim }}
        >
          {descripcion}
        </span>
      </span>
    </button>
  );
}

const inputStyle = {
  background: C.cardSoft,
  ...fontBody,
  fontSize: 14,
  color: C.text,
  border: `1px solid ${C.line}`,
};

// ---------- Asistente ----------

/** Al guardar el perfil, la página lo detecta sola y entra en la app. */
export function Onboarding() {
  const [paso, setPaso] = useState(0);
  const [p, setP] = useState<PerfilUsuario>(PERFIL_VACIO);
  const [errorFoto, setErrorFoto] = useState("");
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof PerfilUsuario>(k: K, v: PerfilUsuario[K]) {
    setP((prev) => ({ ...prev, [k]: v }));
  }

  async function elegirFoto(file: File | undefined) {
    if (!file) return;
    setErrorFoto("");
    setCargandoFoto(true);
    try {
      set("foto", await fotoDesdeArchivo(file));
    } catch (e) {
      setErrorFoto(e instanceof Error ? e.message : "No se pudo usar esa imagen.");
    } finally {
      setCargandoFoto(false);
    }
  }

  // Qué falta para poder pasar al siguiente paso.
  const faltas: string[] = [];
  if (paso === 0) {
    if (!p.foto) faltas.push("una foto");
    if (p.usuario.trim().length < MIN_USUARIO) faltas.push("un nombre de usuario");
    if (p.edad < EDAD_MINIMA || p.edad > EDAD_MAXIMA) faltas.push("una edad válida");
    if (p.idiomas.length === 0) faltas.push("al menos un idioma");
  }
  if (paso === 1 && !p.fechaInicio) faltas.push("la fecha de inicio");
  if (paso === 2 && p.descripcion.trim().length < MIN_DESCRIPCION) {
    faltas.push("una descripción algo más larga");
  }
  if (paso === 3 && p.paradas.length === 0) faltas.push("alguna parada favorita");
  const puedeSeguir = faltas.length === 0;

  function siguiente() {
    if (!puedeSeguir) return;
    if (paso < PASOS.length - 1) {
      setPaso(paso + 1);
      return;
    }
    const perfil = { ...p, usuario: p.usuario.trim(), descripcion: p.descripcion.trim() };
    if (!guardarPerfil(perfil)) {
      setErrorGuardado(
        "No se ha podido guardar el perfil en este navegador. Si estás en modo privado, prueba en una ventana normal.",
      );
    }
  }

  return (
    <div style={{ ...fontBody, background: C.bg, minHeight: "100vh" }}>
      <div className="max-w-md mx-auto px-6 pt-8 pb-16">
        <header className="text-center mb-5">
          <p
            style={{
              ...fontBody,
              fontSize: 12,
              letterSpacing: 2,
              color: C.sky,
              fontWeight: 800,
            }}
          >
            EL CAMINO SE COMPARTE
          </p>
          <h1 style={{ ...fontDisplay, fontSize: 28, color: C.text, marginTop: 4 }}>
            Compostela Match
          </h1>
        </header>

        {/* Progreso: cuántos pasos quedan y en cuál estás. */}
        <div className="mb-6">
          <div className="flex items-baseline justify-between mb-2">
            <h2 style={{ ...fontDisplay, fontSize: 20, color: C.text }}>
              {PASOS[paso]}
            </h2>
            <span style={{ ...fontBody, fontSize: 12, color: C.textDim, fontWeight: 700 }}>
              Paso {paso + 1} de {PASOS.length}
            </span>
          </div>
          <div className="flex gap-1.5">
            {PASOS.map((_, i) => (
              <span
                key={i}
                className="flex-1 rounded-full"
                style={{ height: 5, background: i <= paso ? C.gold : C.line }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-6">
          {paso === 0 && (
            <>
              <Pregunta
                titulo="Tu foto"
                ayuda="Obligatoria. En una app de conocer gente, un perfil sin cara no genera confianza."
              >
                <div className="flex items-center gap-4">
                  <span
                    className="rounded-full shrink-0 flex items-center justify-center overflow-hidden"
                    style={{
                      width: 84,
                      height: 84,
                      background: C.cardSoft,
                      border: `2px dashed ${p.foto ? "transparent" : C.line}`,
                    }}
                  >
                    {p.foto ? (
                      // Es un data URL local, next/image no aporta nada aquí.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.foto}
                        alt="Tu foto de perfil"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <Camera size={26} color={C.textDim} />
                    )}
                  </span>
                  <div>
                    <button
                      onClick={() => fileRef.current?.click()}
                      disabled={cargandoFoto}
                      className="px-4 py-2.5 rounded-2xl"
                      style={{
                        background: C.text,
                        color: C.card,
                        ...fontBody,
                        fontWeight: 800,
                        fontSize: 13,
                        opacity: cargandoFoto ? 0.6 : 1,
                      }}
                    >
                      {cargandoFoto
                        ? "Procesando…"
                        : p.foto
                          ? "Cambiar foto"
                          : "Elegir foto"}
                    </button>
                    <p style={{ ...fontBody, fontSize: 11.5, color: C.textDim, marginTop: 6 }}>
                      Se recorta cuadrada y se reduce en tu móvil.
                    </p>
                  </div>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => elegirFoto(e.target.files?.[0])}
                />
                {errorFoto && (
                  <p style={{ ...fontBody, fontSize: 12.5, color: C.coral, marginTop: 8 }}>
                    {errorFoto}
                  </p>
                )}
              </Pregunta>

              <Pregunta
                titulo="Nombre de usuario"
                ayuda="Es lo que verán los demás. No hace falta tu nombre real."
              >
                <input
                  value={p.usuario}
                  onChange={(e) => set("usuario", e.target.value)}
                  placeholder="Ej: peregrino_del_norte"
                  maxLength={24}
                  className="w-full px-4 py-3 rounded-xl outline-none"
                  style={inputStyle}
                />
              </Pregunta>

              <div className="flex gap-4">
                <label className="flex flex-col gap-1.5">
                  <span style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
                    EDAD
                  </span>
                  <input
                    type="number"
                    min={EDAD_MINIMA}
                    max={EDAD_MAXIMA}
                    value={p.edad}
                    onChange={(e) => set("edad", Number(e.target.value))}
                    className="w-24 px-4 py-3 rounded-xl outline-none text-center"
                    style={inputStyle}
                  />
                </label>
                <label className="flex-1 flex flex-col gap-1.5">
                  <span style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
                    DE DÓNDE ERES
                  </span>
                  <input
                    value={p.origen}
                    onChange={(e) => set("origen", e.target.value)}
                    placeholder="Opcional"
                    maxLength={40}
                    className="w-full px-4 py-3 rounded-xl outline-none"
                    style={inputStyle}
                  />
                </label>
              </div>
              <p style={{ ...fontBody, fontSize: 11.5, color: C.textDim, marginTop: -12 }}>
                Solo para mayores de {EDAD_MINIMA} años.
              </p>

              <Pregunta titulo="Género">
                <div className="flex gap-2 flex-wrap">
                  {GENEROS.map((g) => (
                    <Chip
                      key={g.k}
                      active={p.genero === g.k}
                      onClick={() => set("genero", g.k)}
                    >
                      {g.l}
                    </Chip>
                  ))}
                </div>
              </Pregunta>

              <Pregunta titulo="Idiomas" ayuda="Los que hablas lo bastante para charlar caminando.">
                <div className="flex gap-2 flex-wrap">
                  {IDIOMAS.map((i) => (
                    <Chip
                      key={i.k}
                      active={p.idiomas.includes(i.k)}
                      onClick={() =>
                        set(
                          "idiomas",
                          p.idiomas.includes(i.k)
                            ? p.idiomas.filter((x) => x !== i.k)
                            : [...p.idiomas, i.k],
                        )
                      }
                    >
                      {i.l}
                    </Chip>
                  ))}
                </div>
              </Pregunta>
            </>
          )}

          {paso === 1 && (
            <>
              <Pregunta
                titulo="Qué ruta vas a hacer"
                ayuda="Es lo que más pesa al buscarte compañía: en rutas distintas no os cruzáis."
              >
                <div className="space-y-2">
                  {RUTAS.map((r) => (
                    <OpcionCard
                      key={r.id}
                      titulo={`${r.nombre} · ~${r.km} km`}
                      descripcion={r.descripcion}
                      active={p.rutaId === r.id}
                      onClick={() => {
                        // Al cambiar de ruta, la etapa anterior ya no vale.
                        const primera = etapasDeRuta(r.id)[0];
                        setP((prev) => ({
                          ...prev,
                          rutaId: r.id,
                          etapa: primera ? primera.id : 1,
                        }));
                      }}
                    />
                  ))}
                </div>
              </Pregunta>

              <Pregunta titulo="¿A pie o en bici?">
                <div className="flex gap-3">
                  <Chip
                    icon={Footprints}
                    active={p.modo === "pie"}
                    onClick={() => set("modo", "pie")}
                  >
                    A pie
                  </Chip>
                  <Chip
                    icon={Bike}
                    active={p.modo === "bici"}
                    onClick={() => set("modo", "bici")}
                  >
                    Bicicleta
                  </Chip>
                </div>
              </Pregunta>

              <Pregunta titulo="Tu ritmo">
                <div className="flex gap-3 flex-wrap">
                  {RITMOS.map((r) => (
                    <Chip key={r} active={p.ritmo === r} onClick={() => set("ritmo", r)}>
                      {RITMO_LABEL[r]}
                    </Chip>
                  ))}
                </div>
                <p style={{ ...fontBody, fontSize: 13, color: C.textDim, marginTop: 10 }}>
                  ~{RITMO_KMDIA[p.ritmo]} km/día · {rutaPorId(p.rutaId).nombre} completo
                  en{" "}
                  <span style={{ color: C.goldDark, fontWeight: 800 }}>
                    {diasEstimados(p.ritmo, rutaPorId(p.rutaId).km)} días
                  </span>
                </p>
              </Pregunta>

              <Pregunta titulo="Cuándo empiezas">
                <input
                  type="date"
                  value={p.fechaInicio}
                  onChange={(e) => set("fechaInicio", e.target.value)}
                  className="w-full px-4 py-3 rounded-xl outline-none"
                  style={inputStyle}
                />
              </Pregunta>

              <Pregunta titulo="Días disponibles">
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="5"
                    max="45"
                    value={p.dias}
                    onChange={(e) => set("dias", Number(e.target.value))}
                    style={{ accentColor: C.gold, flex: 1 }}
                  />
                  <span
                    style={{
                      ...fontBody,
                      fontWeight: 800,
                      color: C.text,
                      fontSize: 15,
                      width: 66,
                      textAlign: "right",
                    }}
                  >
                    {p.dias} días
                  </span>
                </div>
              </Pregunta>

              <Pregunta titulo="Dónde empiezas">
                {etapasDeRuta(p.rutaId).length > 0 ? (
                  <select
                    value={p.etapa}
                    onChange={(e) => set("etapa", Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-xl outline-none"
                    style={inputStyle}
                  >
                    {etapasDeRuta(p.rutaId).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.from}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p
                    className="rounded-2xl px-4 py-3"
                    style={{
                      ...fontBody,
                      fontSize: 12.5,
                      color: C.textDim,
                      background: C.cardSoft,
                    }}
                  >
                    Todavía no tenemos las etapas de esta ruta cargadas. Empezarás en{" "}
                    <b>{rutaPorId(p.rutaId).desde}</b>, su punto de partida habitual.
                  </p>
                )}
              </Pregunta>

              <Pregunta titulo="Dónde prefieres dormir">
                <div className="flex gap-2 flex-wrap">
                  {ALOJAMIENTOS.map((a) => (
                    <Chip
                      key={a.k}
                      active={p.alojamiento === a.k}
                      onClick={() => set("alojamiento", a.k)}
                    >
                      {a.l}
                    </Chip>
                  ))}
                </div>
              </Pregunta>
            </>
          )}

          {paso === 2 && (
            <>
              <Pregunta titulo="¿Por qué haces el Camino?">
                <div className="flex gap-2 flex-wrap">
                  {MOTIVOS.map((m) => (
                    <Chip key={m.k} active={p.motivo === m.k} onClick={() => set("motivo", m.k)}>
                      {m.l}
                    </Chip>
                  ))}
                </div>
              </Pregunta>

              <Pregunta titulo="Caminando, ¿eres de hablar?">
                <div className="space-y-2">
                  {SOCIABILIDADES.map((s) => (
                    <OpcionCard
                      key={s.k}
                      titulo={s.l}
                      descripcion={s.d}
                      active={p.sociabilidad === s.k}
                      onClick={() => set("sociabilidad", s.k)}
                    />
                  ))}
                </div>
              </Pregunta>

              <Pregunta titulo="¿A qué hora arrancas?">
                <div className="space-y-2">
                  {MADRUGARES.map((m) => (
                    <OpcionCard
                      key={m.k}
                      titulo={m.l}
                      descripcion={m.d}
                      active={p.madrugar === m.k}
                      onClick={() => set("madrugar", m.k)}
                    />
                  ))}
                </div>
              </Pregunta>

              <Pregunta titulo="Al terminar la etapa">
                <div className="space-y-2">
                  {NOCHES.map((n) => (
                    <OpcionCard
                      key={n.k}
                      titulo={n.l}
                      descripcion={n.d}
                      active={p.noche === n.k}
                      onClick={() => set("noche", n.k)}
                    />
                  ))}
                </div>
              </Pregunta>

              <Pregunta
                titulo="Cuéntate en dos líneas"
                ayuda="Lo que leerá la gente antes de decidir si camina contigo."
              >
                <textarea
                  value={p.descripcion}
                  onChange={(e) =>
                    set("descripcion", e.target.value.slice(0, MAX_DESCRIPCION))
                  }
                  rows={3}
                  placeholder="Ej: Tercera vez en el Camino. Salgo temprano, paro a comer donde huela bien y me gusta llegar sin prisa."
                  className="w-full px-4 py-3 rounded-xl outline-none resize-none"
                  style={inputStyle}
                />
                <p
                  style={{
                    ...fontBody,
                    fontSize: 11.5,
                    color: C.textDim,
                    marginTop: 4,
                    textAlign: "right",
                  }}
                >
                  {p.descripcion.length}/{MAX_DESCRIPCION}
                </p>
              </Pregunta>
            </>
          )}

          {paso === 3 && (
            <>
              <Pregunta titulo="¿Qué buscas?">
                <div className="space-y-2">
                  {BUSCAS.map((b) => (
                    <OpcionCard
                      key={b.k}
                      titulo={b.l}
                      descripcion={b.d}
                      active={p.busca === b.k}
                      onClick={() => set("busca", b.k)}
                    />
                  ))}
                </div>
              </Pregunta>

              <Pregunta
                titulo="Tus paradas favoritas"
                ayuda="Elige al menos una. Se usa para emparejarte con gente que para donde tú."
              >
                <div className="flex gap-2 flex-wrap">
                  {PARADAS.map((o) => (
                    <Chip
                      key={o.k}
                      icon={o.i}
                      active={p.paradas.includes(o.k)}
                      onClick={() =>
                        set(
                          "paradas",
                          p.paradas.includes(o.k)
                            ? p.paradas.filter((x) => x !== o.k)
                            : [...p.paradas, o.k],
                        )
                      }
                    >
                      {o.l}
                    </Chip>
                  ))}
                </div>
              </Pregunta>

              <p
                className="rounded-2xl px-4 py-3"
                style={{
                  ...fontBody,
                  fontSize: 12.5,
                  color: C.textDim,
                  background: C.cardSoft,
                }}
              >
                Tu perfil se guarda solo en este dispositivo por ahora. Cuando la app tenga
                cuentas de usuario, viajará contigo a cualquier móvil.
              </p>
            </>
          )}
        </div>

        {faltas.length > 0 && (
          <p style={{ ...fontBody, fontSize: 12.5, color: C.textDim, marginTop: 16 }}>
            Falta {faltas.join(" y ")}.
          </p>
        )}
        {errorGuardado && (
          <p style={{ ...fontBody, fontSize: 12.5, color: C.coral, marginTop: 12 }}>
            {errorGuardado}
          </p>
        )}

        <div className="flex gap-3 mt-6">
          {paso > 0 && (
            <button
              onClick={() => setPaso(paso - 1)}
              className="px-4 py-3.5 rounded-2xl flex items-center gap-1"
              style={{
                background: C.cardSoft,
                color: C.text,
                ...fontBody,
                fontWeight: 800,
                fontSize: 14,
              }}
            >
              <ChevronLeft size={16} /> Atrás
            </button>
          )}
          <button
            onClick={siguiente}
            disabled={!puedeSeguir}
            className="flex-1 py-3.5 rounded-2xl flex items-center justify-center gap-2"
            style={{
              background: paso === PASOS.length - 1 ? C.gold : C.text,
              color: paso === PASOS.length - 1 ? C.onGold : C.card,
              ...fontBody,
              fontWeight: 800,
              fontSize: 15,
              opacity: puedeSeguir ? 1 : 0.45,
            }}
          >
            {paso === PASOS.length - 1 ? "Empezar el Camino" : "Siguiente"}
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
