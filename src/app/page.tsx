"use client";

import { useState } from "react";
import { BottomNav } from "@/components/BottomNav";
import { DescubreTab } from "@/components/DescubreTab";
import { GruposTab } from "@/components/GruposTab";
import { PerfilTab } from "@/components/PerfilTab";
import { RutaTab } from "@/components/RutaTab";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { Profile, TabKey } from "@/lib/types";

const PERFIL_INICIAL: Profile = {
  viaje: "solo",
  modo: "pie",
  ritmo: "moderado",
  paradas: ["comer", "fotos"],
  dias: 20,
  etapa: 3,
};

export default function Home() {
  const [tab, setTab] = useState<TabKey>("perfil");
  const [profile, setProfile] = useState<Profile>(PERFIL_INICIAL);

  return (
    <div style={{ ...fontBody, background: C.bg, minHeight: "100vh" }}>
      <div className="max-w-md mx-auto px-6 pt-8 pb-16">
        <header className="text-center mb-6">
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
          <h1 style={{ ...fontDisplay, fontSize: 30, color: C.text, marginTop: 4 }}>
            Compostela Match
          </h1>
        </header>

        <BottomNav tab={tab} setTab={setTab} />

        {tab === "perfil" && (
          <PerfilTab
            profile={profile}
            setProfile={setProfile}
            goRuta={() => setTab("ruta")}
          />
        )}
        {tab === "ruta" && <RutaTab profile={profile} />}
        {tab === "descubre" && <DescubreTab profile={profile} />}
        {tab === "grupos" && <GruposTab profile={profile} />}
      </div>
    </div>
  );
}
