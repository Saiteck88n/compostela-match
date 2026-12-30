import { URL_APP, WEB_PUBLICA } from "@compostela/core";
import { Cookies, RUTA_COOKIES } from "@/components/Cookies";
import { Simbolo } from "@/components/Simbolo";
import Link from "next/link";
import { EnlacesRutas, RUTA_COMPANEROS } from "@/vistas/Companeros";
import { SelectorIdioma } from "@/components/SelectorIdioma";
import { enlace, traductor, type Idioma } from "@/i18n";
import { pasos, seguridad } from "@/lib/portada";
import { C, fontBody, fontDisplay, fontEditorial } from "@/lib/tokens";

/**
 * Portada del tema «pincelada»: piedra clara, tinta azul y la flecha amarilla
 * pintada en los muros del Camino. El azul de fondo solo va en el logo. La app de verdad (cuentas, Descubre, chat y grupos) es la
 * de Expo; aquí solo se explica y se enlaza.
 */

/** Pueblos del Camino Francés, en orden, para la banda amarilla. */
const PUEBLOS = [
  "Roncesvalles",
  "Pamplona",
  "Logroño",
  "Burgos",
  "León",
  "Astorga",
  "Ponferrada",
  "O Cebreiro",
  "Sarria",
  "Santiago",
];

function BotonApp({ texto }: { texto: string }) {
  return (
    <a
      href={URL_APP}
      className="inline-block transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-4"
      style={{
        ...fontDisplay,
        background: C.gold,
        color: C.onGold,
        padding: "18px 30px",
        fontSize: 22,
        letterSpacing: 1,
        textTransform: "uppercase",
        outlineColor: C.sky,
      }}
    >
      {texto}
    </a>
  );
}

/** La flecha amarilla, como pintada a brocha. */
function Flecha() {
  return (
    <svg viewBox="0 0 1200 240" className="block w-full h-auto" style={{ maxHeight: 220 }} aria-hidden>
      <path d="M30 130 C300 104 620 128 930 112" fill="none" stroke={C.gold} strokeWidth="70" strokeLinecap="round" />
      <path
        d="M860 20 L1110 116 L870 216"
        fill="none"
        stroke={C.gold}
        strokeWidth="70"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PortadaFlecha({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  const PASOS = pasos(t);
  const SEGURIDAD = seguridad(t);
  const a = (ruta: string) => enlace(idioma, ruta);
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1 overflow-hidden">
      <Cookies idioma={idioma} />
      {/* Para que Google muestre el nombre del sitio. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "Yagora", url: WEB_PUBLICA }),
        }}
      />
      <header className="max-w-6xl mx-auto px-6 py-6 flex flex-wrap gap-4 items-center justify-between">
        <span className="flex items-center gap-3" style={{ ...fontDisplay, fontSize: 22, letterSpacing: 1 }}>
          <Simbolo tam={34} />
          YAGORA
        </span>
        <nav className="flex flex-wrap gap-6 items-center" style={{ fontSize: 15 }} aria-label={t("Principal")}>
          <Link href={a(RUTA_COMPANEROS)} style={{ color: C.text }}>
            {t("Buscar compañeros")}
          </Link>
          <Link href={a("/caminos")} style={{ color: C.text }}>
            {t("Caminos y etapas")}
          </Link>
          <Link href={a("/planificar")} style={{ color: C.text }}>
            {t("Planificar")}
          </Link>
          <Link href={a("/normas")} style={{ color: C.text }}>
            {t("Seguridad")}
          </Link>
          <SelectorIdioma idioma={idioma} ruta="/" color={C.text} fondo={C.card} />
          <a href={URL_APP} style={{ background: C.gold, color: C.onGold, padding: "10px 18px", fontWeight: 700 }}>
            {t("Abrir la app")}
          </a>
        </nav>
      </header>

      <section className="max-w-6xl mx-auto px-6 pt-6 pb-20">
        {/* En escritorio, titular a la izquierda y frase + botón a la derecha:
            todo a la vista en un portátil (1280×800) sin bajar. */}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-end">
          <h1
            style={{
              ...fontDisplay,
              fontSize: "clamp(56px, 8.5vw, 120px)",
              lineHeight: 0.92,
              textTransform: "uppercase",
              maxWidth: "9ch",
              overflowWrap: "break-word",
              minWidth: 0,
            }}
          >
            {t("Encuentra con quién hacer el Camino")}
          </h1>
          <div className="flex flex-col gap-6 items-start lg:pb-3">
            <p style={{ ...fontEditorial, fontSize: "clamp(22px, 2.4vw, 30px)", lineHeight: 1.25, maxWidth: "26ch" }}>
              {t("Peregrinos y grupos de tu misma ruta, que salen las mismas semanas y caminan a tu ritmo.")}{" "}
              <i style={{ color: C.goldDark }}>{t("Gratis y sin anuncios.")}</i>
            </p>
            <div className="flex flex-col gap-3 items-start">
              <BotonApp texto={t("Sigue la flecha")} />
              <span style={{ fontSize: 14, color: C.textDim }}>{t("Funciona en el navegador del móvil. Pronto en las tiendas.")}</span>
            </div>
          </div>
        </div>
        <div className="mt-8">
          <Flecha />
        </div>
      </section>

      <div
        style={{
          ...fontDisplay,
          background: C.gold,
          color: C.onGold,
          fontSize: "clamp(28px, 3.6vw, 44px)",
          letterSpacing: 1,
          padding: "20px 0",
          transform: "rotate(-1.5deg)",
          margin: "0 -40px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textTransform: "uppercase",
        }}
        aria-label={t("Del Camino Francés: {pueblos}", { pueblos: PUEBLOS.join(", ") })}
      >
        <span aria-hidden>{[...PUEBLOS, ...PUEBLOS].join(" · ")}</span>
      </div>

      <section className="max-w-6xl mx-auto px-6 pt-28 pb-24">
        <h2 style={{ ...fontDisplay, fontSize: "clamp(44px, 6vw, 72px)", lineHeight: 1, textTransform: "uppercase" }}>
          {t("Cómo funciona")}
        </h2>
        <ol className="grid gap-12 md:grid-cols-3 mt-14">
          {PASOS.map((p, i) => (
            <li key={p.titulo}>
              <span style={{ ...fontDisplay, fontSize: 112, lineHeight: 0.8, color: C.gold }} aria-hidden>
                {i + 1}
              </span>
              <h3 style={{ ...fontEditorial, fontSize: 32, marginTop: 20 }}>{p.titulo}</h3>
              <p style={{ fontSize: 16, lineHeight: 1.6, color: C.textDim, marginTop: 10 }}>{p.texto}</p>
            </li>
          ))}
        </ol>
        <h2 style={{ ...fontEditorial, fontSize: 32, marginTop: 72 }}>{t("Elige tu ruta")}</h2>
        <EnlacesRutas idioma={idioma} />
      </section>

      <section style={{ background: C.card, color: C.text }}>
        <div className="max-w-6xl mx-auto px-6 py-24 grid gap-12 md:grid-cols-2">
          <div>
            <h2 style={{ ...fontEditorial, fontSize: "clamp(40px, 5vw, 60px)", lineHeight: 1 }}>
              {t("Tu seguridad,")} <span style={{ color: C.goldDark }}>{t("lo primero")}</span>
            </h2>
            <p style={{ fontSize: 18, lineHeight: 1.6, color: C.textDim, marginTop: 20 }}>
              {t("Así cuidamos de ti en Yagora.")}
            </p>
            <Link href={a("/normas")} className="inline-block mt-6 font-bold" style={{ color: C.text }}>
              {t("Leer las normas de la comunidad")}
            </Link>
          </div>
          <ul style={{ fontSize: 18, lineHeight: 1.45 }}>
            {SEGURIDAD.map((s, i) => (
              <li
                key={s}
                style={{
                  padding: "16px 0",
                  borderTop: `2px solid ${C.line}`,
                  borderBottom: i === SEGURIDAD.length - 1 ? `2px solid ${C.line}` : undefined,
                }}
              >
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-28 flex flex-wrap gap-10 items-end justify-between">
        <h2
          style={{
            ...fontDisplay,
            fontSize: "clamp(52px, 8vw, 108px)",
            lineHeight: 0.95,
            textTransform: "uppercase",
            maxWidth: "10ch",
          }}
        >
          {t("¿Ya sabes cuándo sales?")}
        </h2>
        <div className="flex flex-col gap-4 items-start">
          <p style={{ fontSize: 18, lineHeight: 1.5, color: C.textDim, maxWidth: "30ch" }}>
            {t("Crea tu perfil en un par de minutos y mira quién coincide contigo.")}
          </p>
          <BotonApp texto={t("Abrir la app")} />
          <p style={{ fontSize: 13, color: C.textDim }}>{t("Versión de pruebas: puede cambiar y los datos de prueba podrían borrarse.")}</p>
        </div>
      </section>

      <footer style={{ borderTop: `1px solid ${C.line}` }}>
        <div
          className="max-w-6xl mx-auto px-6 py-6 flex flex-wrap gap-x-6 gap-y-2 justify-between"
          style={{ fontSize: 14, color: C.textDim }}
        >
          <span>Yagora</span>
          <nav className="flex flex-wrap gap-5" aria-label={t("Información legal")}>
            <Link href={a("/caminos")} style={{ color: C.sky }}>
              {t("Caminos y etapas")}
            </Link>
            <Link href={a("/normas")} style={{ color: C.sky }}>
              {t("Normas")}
            </Link>
            <Link href={a("/proteccion-menores")} style={{ color: C.sky }}>
              {t("Protección de menores")}
            </Link>
            <Link href={a("/borrar-cuenta")} style={{ color: C.sky }}>
              {t("Borrar tu cuenta")}
            </Link>
            <Link href={a("/privacidad")} style={{ color: C.sky }}>
              {t("Privacidad")}
            </Link>
            <Link href={a(RUTA_COOKIES)} style={{ color: C.sky }}>
              {t("Cookies")}
            </Link>
            <Link href={a("/terminos")} style={{ color: C.sky }}>
              {t("Términos")}
            </Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
