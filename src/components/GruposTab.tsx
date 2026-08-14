"use client";

import { Bike, Calendar, Footprints, Plus, Users } from "lucide-react";
import { useState } from "react";
import { Chip, ModoIcon } from "@/components/ui";
import { RITMO_LABEL, RITMOS, formatFecha, rutaPorId } from "@/lib/data";
import { AVATARES, C, fontBody, fontDisplay } from "@/lib/tokens";
import type { Grupo, Modo, PerfilUsuario, Ritmo } from "@/lib/types";

type NuevoGrupo = {
  nombre: string;
  descripcion: string;
  modo: Modo;
  ritmo: Ritmo;
  plazas: number;
  fecha: string;
};

const NUEVO_VACIO: NuevoGrupo = {
  nombre: "",
  descripcion: "",
  modo: "pie",
  ritmo: "moderado",
  plazas: 4,
  fecha: "",
};

const inputStyle = {
  background: C.cardSoft,
  ...fontBody,
  fontSize: 14,
  color: C.text,
  border: `1px solid ${C.line}`,
};

export function GruposTab({ profile }: { profile: PerfilUsuario }) {
  const [misGrupos, setMisGrupos] = useState<Grupo[]>([]);
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState<NuevoGrupo>(NUEVO_VACIO);

  function crear() {
    if (!nuevo.nombre.trim()) return;
    const grupo: Grupo = {
      id: Date.now(),
      nombre: nuevo.nombre,
      descripcion: nuevo.descripcion,
      modo: nuevo.modo,
      ritmo: nuevo.ritmo,
      fecha: nuevo.fecha,
      plazasTotal: nuevo.plazas,
      plazasOcupadas: 1, // el organizador ya ocupa una plaza
      // El grupo hereda la ruta del organizador: no se mezclan rutas.
      rutaId: profile.rutaId,
      etapa: profile.etapa,
      miembros: [AVATARES[0]],
    };
    setMisGrupos((g) => [grupo, ...g]);
    setNuevo(NUEVO_VACIO);
    setCreando(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <p style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
            GRUPOS
          </p>
          <h2 style={{ ...fontDisplay, fontSize: 21, color: C.text }}>Tus grupos</h2>
        </div>
        <button
          onClick={() => setCreando((c) => !c)}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl"
          style={{
            background: creando ? C.cardSoft : C.text,
            color: creando ? C.text : C.card,
            ...fontBody,
            fontWeight: 800,
            fontSize: 13,
          }}
        >
          <Plus size={15} /> {creando ? "Cancelar" : "Crear grupo"}
        </button>
      </div>

      {creando && (
        <div
          className="rounded-3xl p-5 mb-5 space-y-4"
          style={{ background: C.card, border: `1.5px solid ${C.line}` }}
        >
          <input
            value={nuevo.nombre}
            onChange={(e) => setNuevo((n) => ({ ...n, nombre: e.target.value }))}
            placeholder="Nombre del grupo"
            className="w-full px-4 py-3 rounded-xl outline-none"
            style={inputStyle}
          />
          <textarea
            value={nuevo.descripcion}
            onChange={(e) => setNuevo((n) => ({ ...n, descripcion: e.target.value }))}
            placeholder="¿Qué buscáis? Ej: gente tranquila, con ganas de fotos y buena mesa"
            rows={2}
            className="w-full px-4 py-3 rounded-xl outline-none resize-none"
            style={inputStyle}
          />
          <div className="flex gap-2 flex-wrap">
            <Chip
              icon={Footprints}
              active={nuevo.modo === "pie"}
              onClick={() => setNuevo((n) => ({ ...n, modo: "pie" }))}
            >
              A pie
            </Chip>
            <Chip
              icon={Bike}
              active={nuevo.modo === "bici"}
              onClick={() => setNuevo((n) => ({ ...n, modo: "bici" }))}
            >
              Bicicleta
            </Chip>
          </div>
          <div className="flex gap-2 flex-wrap">
            {RITMOS.map((r) => (
              <Chip
                key={r}
                active={nuevo.ritmo === r}
                onClick={() => setNuevo((n) => ({ ...n, ritmo: r }))}
              >
                {RITMO_LABEL[r]}
              </Chip>
            ))}
          </div>
          <div className="flex items-end gap-4">
            <label className="flex-1 flex flex-col gap-1.5">
              <span style={{ ...fontBody, fontSize: 12, color: C.textDim, fontWeight: 700 }}>
                Fecha de inicio
              </span>
              <input
                type="date"
                value={nuevo.fecha}
                onChange={(e) => setNuevo((n) => ({ ...n, fecha: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl outline-none"
                style={inputStyle}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span style={{ ...fontBody, fontSize: 12, color: C.textDim, fontWeight: 700 }}>
                Plazas
              </span>
              <input
                type="number"
                min={2}
                max={10}
                value={nuevo.plazas}
                onChange={(e) => setNuevo((n) => ({ ...n, plazas: Number(e.target.value) }))}
                className="w-16 px-3 py-3 rounded-xl outline-none text-center"
                style={inputStyle}
              />
            </label>
          </div>
          <button
            onClick={crear}
            className="w-full py-3 rounded-xl"
            style={{ background: C.gold, color: C.onGold, ...fontBody, fontWeight: 800 }}
          >
            Publicar grupo
          </button>
        </div>
      )}

      {misGrupos.length === 0 && !creando && (
        <div
          className="rounded-3xl p-6 flex flex-col items-center text-center gap-2 mb-5"
          style={{ background: C.cardSoft, border: `1.5px dashed ${C.line}` }}
        >
          <Users color={C.sky} />
          <p style={{ ...fontBody, fontSize: 13, color: C.textDim }}>
            Aún no has creado ni te has unido a ningún grupo. Crea uno o búscalos en
            Descubre → Grupos.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {misGrupos.map((g) => (
          <div
            key={g.id}
            className="rounded-2xl p-4"
            style={{ background: C.card, border: `1.5px solid ${C.gold}` }}
          >
            <div className="flex items-center justify-between">
              <h3 style={{ ...fontDisplay, fontSize: 17, color: C.text }}>{g.nombre}</h3>
              <span
                className="px-2.5 py-1 rounded-full"
                style={{
                  background: C.goldSoft,
                  ...fontBody,
                  fontSize: 11,
                  fontWeight: 800,
                  color: C.goldDark,
                }}
              >
                {g.plazasOcupadas}/{g.plazasTotal} plazas
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
                {rutaPorId(g.rutaId).nombre}
              </span>
              <span
                className="flex items-center gap-1"
                style={{ ...fontBody, fontSize: 12, color: C.textDim, fontWeight: 700 }}
              >
                <ModoIcon modo={g.modo} color={C.textDim} />{" "}
                {g.modo === "pie" ? "A pie" : "Bicicleta"}
              </span>
              <span style={{ ...fontBody, fontSize: 12, color: C.textDim, fontWeight: 700 }}>
                · {RITMO_LABEL[g.ritmo]}
              </span>
              {g.fecha && (
                <span
                  className="flex items-center gap-1"
                  style={{ ...fontBody, fontSize: 12, color: C.textDim, fontWeight: 700 }}
                >
                  <Calendar size={12} /> {formatFecha(g.fecha)}
                </span>
              )}
            </div>
            {g.descripcion && (
              <p style={{ ...fontBody, fontSize: 13, color: C.text, marginTop: 8 }}>
                {g.descripcion}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
