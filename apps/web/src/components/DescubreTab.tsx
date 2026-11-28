"use client";

import { Calendar, Heart, Sparkles, UserRound, Users, X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { AvatarStack, ModoIcon } from "@/components/ui";
import {
  GRUPOS_DEMO,
  PERSONAS,
  RITMO_LABEL,
  compatGrupo,
  compatPersona,
  formatFecha,
  rutaPorId,
} from "@compostela/core";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { Grupo, PerfilUsuario, Persona } from "@compostela/core";

type DeckMode = "personas" | "grupos";
type Card = Persona | Grupo;
type Exiting = { id: number; dir: "like" | "pass" };

function esPersona(item: Card): item is Persona {
  return "bio" in item;
}

const MODOS: { k: DeckMode; l: string; i: LucideIcon }[] = [
  { k: "personas", l: "Personas", i: UserRound },
  { k: "grupos", l: "Grupos", i: Users },
];

export function DescubreTab({ profile }: { profile: PerfilUsuario }) {
  const [modo, setModo] = useState<DeckMode>("personas");
  const [deckP, setDeckP] = useState<Persona[]>(PERSONAS);
  const [deckG, setDeckG] = useState<Grupo[]>(GRUPOS_DEMO);
  const [matches, setMatches] = useState<Card[]>([]);
  const [exiting, setExiting] = useState<Exiting | null>(null);

  const deck: Card[] = modo === "personas" ? deckP : deckG;
  const current = deck[0];

  function swipe(dir: Exiting["dir"]) {
    if (!current) return;
    setExiting({ id: current.id, dir });
    // Esperamos a que termine la animación antes de retirar la tarjeta.
    setTimeout(() => {
      if (dir === "like") setMatches((m) => [...m, current]);
      if (modo === "personas") setDeckP((d) => d.slice(1));
      else setDeckG((d) => d.slice(1));
      setExiting(null);
    }, 200);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <p style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
            DESCUBRE
          </p>
          <h2 style={{ ...fontDisplay, fontSize: 21, color: C.text }}>
            Encuentra tu compañía
          </h2>
        </div>
        <span
          className="flex items-center gap-1"
          style={{ ...fontBody, fontSize: 12, color: C.textDim, fontWeight: 700 }}
        >
          <Heart size={13} color={C.coral} fill={C.coral} /> {matches.length}
        </span>
      </div>

      <div
        className="flex gap-2 mb-5 p-1 rounded-2xl"
        style={{ background: C.cardSoft, width: "fit-content" }}
      >
        {MODOS.map((o) => {
          const Icon = o.i;
          const active = modo === o.k;
          return (
            <button
              key={o.k}
              onClick={() => setModo(o.k)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl"
              style={{
                background: active ? C.card : "transparent",
                boxShadow: active ? "0 2px 6px rgba(0,0,0,0.06)" : "none",
              }}
            >
              <Icon size={14} color={active ? C.text : C.textDim} />
              <span
                style={{
                  ...fontBody,
                  fontSize: 13,
                  fontWeight: 800,
                  color: active ? C.text : C.textDim,
                }}
              >
                {o.l}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative" style={{ height: 380 }}>
        {!current && (
          <div
            className="h-full rounded-3xl flex flex-col items-center justify-center gap-2 text-center px-6"
            style={{ background: C.card, border: `1.5px dashed ${C.line}` }}
          >
            <Sparkles color={C.gold} />
            <p style={{ ...fontBody, color: C.textDim, fontSize: 14 }}>
              No hay más {modo === "personas" ? "peregrinos" : "grupos"} por ahora.
            </p>
          </div>
        )}

        {/* Solo pintamos 2 tarjetas: la de arriba y un vistazo de la siguiente. */}
        {deck
          .slice(0, 2)
          .reverse()
          .map((item) => {
            const isTop = item.id === current?.id;
            const isExiting = exiting?.id === item.id;
            const score = esPersona(item)
              ? compatPersona(profile, item)
              : compatGrupo(profile, item);

            return (
              <div
                key={item.id}
                className="absolute inset-0 rounded-3xl p-5 flex flex-col justify-between transition-all duration-200"
                style={{
                  background: C.card,
                  border: `1.5px solid ${C.line}`,
                  boxShadow: "0 10px 30px rgba(46,58,52,0.08)",
                  transform: isExiting
                    ? `translateX(${exiting.dir === "like" ? 260 : -260}px) rotate(${
                        exiting.dir === "like" ? 10 : -10
                      }deg)`
                    : isTop
                      ? "translateY(0) scale(1)"
                      : "translateY(10px) scale(0.96)",
                  opacity: isExiting ? 0 : 1,
                  zIndex: isTop ? 2 : 1,
                }}
              >
                {esPersona(item) ? (
                  <div>
                    <div className="flex items-center gap-3">
                      <span
                        className="flex items-center justify-center rounded-full"
                        style={{
                          width: 50,
                          height: 50,
                          background: item.color,
                          ...fontDisplay,
                          color: "#fff",
                          fontSize: 19,
                        }}
                      >
                        {item.nombre[0]}
                      </span>
                      <div>
                        <h3 style={{ ...fontDisplay, fontSize: 19, color: C.text }}>
                          {item.nombre}, {item.edad}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <ModoIcon modo={item.modo} color={C.textDim} />
                          <span
                            style={{
                              ...fontBody,
                              fontSize: 12,
                              color: C.textDim,
                              fontWeight: 700,
                            }}
                          >
                            {item.modo === "pie" ? "A pie" : "Bicicleta"} ·{" "}
                            {RITMO_LABEL[item.ritmo]}
                          </span>
                        </div>
                        <p
                          style={{
                            ...fontBody,
                            fontSize: 12,
                            color: C.sky,
                            fontWeight: 800,
                            marginTop: 2,
                          }}
                        >
                          {rutaPorId(item.rutaId).nombre}
                        </p>
                      </div>
                    </div>
                    <p
                      style={{
                        ...fontBody,
                        fontSize: 14,
                        color: C.text,
                        marginTop: 16,
                        lineHeight: 1.5,
                      }}
                    >
                      {item.bio}
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between">
                      <AvatarStack colors={item.miembros} />
                      <span
                        className="px-2.5 py-1 rounded-full"
                        style={{
                          background: C.skySoft,
                          ...fontBody,
                          fontSize: 11,
                          fontWeight: 800,
                          color: C.skyDark,
                        }}
                      >
                        {item.plazasOcupadas}/{item.plazasTotal} plazas
                      </span>
                    </div>
                    <h3
                      style={{
                        ...fontDisplay,
                        fontSize: 20,
                        color: C.text,
                        marginTop: 12,
                      }}
                    >
                      {item.nombre}
                    </h3>
                    <p
                      style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}
                    >
                      {rutaPorId(item.rutaId).nombre}
                    </p>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span
                        className="flex items-center gap-1"
                        style={{
                          ...fontBody,
                          fontSize: 12,
                          color: C.textDim,
                          fontWeight: 700,
                        }}
                      >
                        <ModoIcon modo={item.modo} color={C.textDim} />{" "}
                        {item.modo === "pie" ? "A pie" : "Bicicleta"}
                      </span>
                      <span
                        style={{
                          ...fontBody,
                          fontSize: 12,
                          color: C.textDim,
                          fontWeight: 700,
                        }}
                      >
                        · {RITMO_LABEL[item.ritmo]}
                      </span>
                      <span
                        className="flex items-center gap-1"
                        style={{
                          ...fontBody,
                          fontSize: 12,
                          color: C.textDim,
                          fontWeight: 700,
                        }}
                      >
                        <Calendar size={12} /> {formatFecha(item.fecha)}
                      </span>
                    </div>
                    <p
                      style={{
                        ...fontBody,
                        fontSize: 14,
                        color: C.text,
                        marginTop: 14,
                        lineHeight: 1.5,
                      }}
                    >
                      {item.descripcion}
                    </p>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span
                      style={{
                        ...fontBody,
                        fontSize: 11,
                        color: C.textDim,
                        fontWeight: 800,
                      }}
                    >
                      COMPATIBILIDAD
                    </span>
                    <span
                      style={{
                        ...fontBody,
                        fontSize: 11,
                        color: C.goldDark,
                        fontWeight: 800,
                      }}
                    >
                      {score}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full" style={{ background: C.cardSoft }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${score}%`, background: C.gold }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {current && (
        <div className="flex justify-center gap-6 mt-6">
          <button
            onClick={() => swipe("pass")}
            aria-label="Pasar"
            className="flex items-center justify-center rounded-full"
            style={{ width: 58, height: 58, background: C.coralSoft }}
          >
            <X color={C.coral} />
          </button>
          <button
            onClick={() => swipe("like")}
            aria-label="Conectar"
            className="flex items-center justify-center rounded-full"
            style={{ width: 58, height: 58, background: C.gold }}
          >
            <Heart color={C.onGold} fill={C.onGold} />
          </button>
        </div>
      )}
    </div>
  );
}
