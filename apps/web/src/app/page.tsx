import { URL_APP } from "@compostela/core";
import { ArrowRight, Footprints, MessageCircle, ShieldCheck, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

/**
 * Portada pública. La app de verdad (cuentas, Descubre, chat y grupos) es la
 * de Expo; aquí solo se explica y se enlaza, sin duplicar su lógica.
 */

const PASOS: { icono: LucideIcon; titulo: string; texto: string }[] = [
  {
    icono: Footprints,
    titulo: "Cuéntanos tu Camino",
    texto: "Ruta, fecha de salida, si vas a pie o en bici, tu ritmo e idiomas. Entras con tu email, sin contraseñas.",
  },
  {
    icono: Users,
    titulo: "Descubre con quién coincides",
    texto: "Te enseñamos peregrinos de tu misma ruta y cuántas semanas coincidís. Si los dos elegís «Caminar juntos», conectáis.",
  },
  {
    icono: MessageCircle,
    titulo: "Hablad y organizaos",
    texto: "Chatea con tus conexiones o únete a un grupo con plazas para ir acompañado desde la primera etapa.",
  },
];

const SEGURIDAD = [
  "Solo mayores de 18 años, con fecha de nacimiento.",
  "Quien no es tu conexión ve tu tramo de edad y la semana de salida, nunca el día ni tu email.",
  "Tu ubicación exacta no sale de tu móvil: a los demás solo les decimos en qué etapa estás, y si tú quieres.",
  "Bloquea o denuncia en un toque. Un posible menor se oculta al momento.",
  "Descarga o borra todos tus datos desde tu perfil.",
];

function BotonApp({ grande = false }: { grande?: boolean }) {
  return (
    <a
      href={URL_APP}
      className="inline-flex items-center justify-center gap-2 rounded-full font-extrabold transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2"
      style={{
        background: C.gold,
        color: C.onGold,
        padding: grande ? "16px 28px" : "12px 22px",
        fontSize: grande ? 17 : 15,
        outlineColor: C.sky,
      }}
    >
      Abrir la app <ArrowRight size={grande ? 20 : 18} aria-hidden />
    </a>
  );
}

export default function Portada() {
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      {/* Cabecera: el azul de las señales del Camino */}
      <section style={{ background: C.sky }}>
        <div className="max-w-5xl mx-auto px-6 pt-14 pb-16 grid gap-10 md:grid-cols-[1.2fr_1fr] items-center">
          <div>
            <p style={{ color: C.gold, fontSize: 12.5, letterSpacing: 2.5, fontWeight: 800 }}>EL CAMINO SE COMPARTE</p>
            <h1
              style={{ ...fontDisplay, color: "#fff", fontSize: "clamp(34px, 6vw, 54px)", lineHeight: 1.05, marginTop: 10, textWrap: "balance" }}
            >
              Encuentra con quién hacer el Camino de Santiago
            </h1>
            <p style={{ color: C.skySoft, fontSize: 17, lineHeight: 1.55, marginTop: 16, maxWidth: "46ch" }}>
              Peregrinos y grupos de tu misma ruta, que salen las mismas semanas y caminan a tu ritmo. Gratis y sin
              anuncios.
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-8">
              <BotonApp grande />
              <span style={{ color: C.skySoft, fontSize: 13.5 }}>Funciona en el navegador del móvil. Pronto en las tiendas.</span>
            </div>
          </div>

          {/* Mojón del Camino: concha amarilla sobre azul, con la distancia típica de una etapa */}
          <div className="justify-self-center" aria-hidden>
            <div
              className="rounded-t-[48px] rounded-b-lg flex flex-col items-center justify-between"
              style={{ width: 190, height: 250, background: "#E9E4D8", padding: "20px 0 18px", boxShadow: "0 18px 40px rgba(0,0,0,.25)" }}
            >
              <div className="rounded-xl grid place-items-center" style={{ width: 130, height: 120, background: C.sky }}>
                <Concha />
              </div>
              <div className="text-center" style={{ color: "#2b2b2b" }}>
                <div style={{ ...fontDisplay, fontSize: 30, lineHeight: 1 }}>K. 100,000</div>
                <div style={{ fontSize: 11, letterSpacing: 1.5, marginTop: 4 }}>SANTIAGO</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cómo funciona: es una secuencia real, por eso va numerada */}
      <section className="max-w-5xl mx-auto px-6 py-14">
        <h2 style={{ ...fontDisplay, fontSize: 28 }}>Cómo funciona</h2>
        <ol className="grid gap-5 md:grid-cols-3 mt-6">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="rounded-2xl p-5" style={{ background: C.card, border: `1.5px solid ${C.line}` }}>
              <div className="flex items-center gap-3">
                <span
                  className="grid place-items-center rounded-full"
                  style={{ width: 34, height: 34, background: C.goldSoft, color: C.goldDark, fontWeight: 800 }}
                >
                  {i + 1}
                </span>
                <p.icono size={20} color={C.sky} aria-hidden />
              </div>
              <h3 style={{ ...fontDisplay, fontSize: 19, marginTop: 14 }}>{p.titulo}</h3>
              <p style={{ fontSize: 14.5, color: C.textDim, lineHeight: 1.55, marginTop: 6 }}>{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Seguridad */}
      <section style={{ background: C.cardSoft }}>
        <div className="max-w-5xl mx-auto px-6 py-14 grid gap-8 md:grid-cols-[1fr_1.3fr]">
          <div>
            <ShieldCheck size={30} color={C.sky} aria-hidden />
            <h2 style={{ ...fontDisplay, fontSize: 28, marginTop: 10 }}>Camina acompañado, con tranquilidad</h2>
            <p style={{ fontSize: 15, color: C.textDim, lineHeight: 1.55, marginTop: 10 }}>
              La app está pensada para caminar acompañado con tranquilidad. La primera vez, quedad en un sitio público.
            </p>
            <Link href="/normas" className="inline-block mt-4 font-bold" style={{ color: C.sky }}>
              Leer las normas de la comunidad
            </Link>
          </div>
          <ul className="grid gap-3">
            {SEGURIDAD.map((s) => (
              <li key={s} className="flex gap-3 rounded-xl p-4" style={{ background: C.card, border: `1.5px solid ${C.line}` }}>
                <span style={{ color: C.goldDark, fontWeight: 800 }} aria-hidden>
                  ›
                </span>
                <span style={{ fontSize: 14.5, lineHeight: 1.5 }}>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Cierre */}
      <section className="max-w-5xl mx-auto px-6 py-14 text-center">
        <h2 style={{ ...fontDisplay, fontSize: 28, textWrap: "balance" }}>¿Ya sabes cuándo sales?</h2>
        <p style={{ fontSize: 15, color: C.textDim, marginTop: 8 }}>Crea tu perfil en un par de minutos y mira quién coincide contigo.</p>
        <div className="mt-6">
          <BotonApp grande />
        </div>
        <p style={{ fontSize: 12.5, color: C.textDim, marginTop: 14 }}>
          Versión de pruebas: puede cambiar y los datos de prueba podrían borrarse.
        </p>
      </section>

      <footer style={{ borderTop: `1px solid ${C.line}` }}>
        <div className="max-w-5xl mx-auto px-6 py-6 flex flex-wrap gap-x-6 gap-y-2 justify-between" style={{ fontSize: 13.5, color: C.textDim }}>
          <span>Compostela Match</span>
          <nav className="flex gap-5" aria-label="Información legal">
            <Link href="/caminos" style={{ color: C.sky }}>Caminos y etapas</Link>
            <Link href="/normas" style={{ color: C.sky }}>Normas</Link>
            <Link href="/privacidad" style={{ color: C.sky }}>Privacidad</Link>
            <Link href="/terminos" style={{ color: C.sky }}>Términos</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}

/** Concha de vieira esquemática, como la de los mojones. */
function Concha() {
  const rayos = [-60, -40, -20, 0, 20, 40, 60];
  return (
    <svg width="86" height="80" viewBox="0 0 86 80" fill="none">
      {rayos.map((a) => (
        <line
          key={a}
          x1="43"
          y1="72"
          x2={43 + Math.sin((a * Math.PI) / 180) * 40}
          y2={72 - Math.cos((a * Math.PI) / 180) * 62}
          stroke={C.gold}
          strokeWidth="6"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
