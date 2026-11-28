"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { BottomNav } from "@/components/BottomNav";
import { DescubreTab } from "@/components/DescubreTab";
import { GruposTab } from "@/components/GruposTab";
import { Onboarding } from "@/components/Onboarding";
import { PerfilTab } from "@/components/PerfilTab";
import { RutaTab } from "@/components/RutaTab";
import {
  guardarPerfil,
  leerPerfil,
  leerPerfilServidor,
  suscribirPerfil,
} from "@/lib/perfil";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { PerfilUsuario, TabKey } from "@compostela/core";

/** La app con perfil ya creado. Se monta con el perfil garantizado. */
function App({ perfilInicial }: { perfilInicial: PerfilUsuario }) {
  const [tab, setTab] = useState<TabKey>("perfil");
  const [profile, setProfile] = useState<PerfilUsuario>(perfilInicial);

  // Cualquier cambio del perfil se guarda solo, sin botón de "guardar".
  useEffect(() => {
    guardarPerfil(profile);
  }, [profile]);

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
        {tab === "ruta" && <RutaTab profile={profile} setProfile={setProfile} />}
        {tab === "descubre" && <DescubreTab profile={profile} />}
        {tab === "grupos" && <GruposTab profile={profile} />}
      </div>
    </div>
  );
}

export default function Home() {
  // undefined = todavía no sabemos (servidor e hidratación); null = usuario nuevo.
  const perfil = useSyncExternalStore(
    suscribirPerfil,
    leerPerfil,
    leerPerfilServidor,
  );

  if (perfil === undefined) {
    return <div style={{ background: C.bg, minHeight: "100vh" }} />;
  }

  if (perfil === null) {
    return <Onboarding />;
  }

  // Al rehacer el perfil hay que remontar la app con el nuevo.
  return <App key={perfil.usuario} perfilInicial={perfil} />;
}
