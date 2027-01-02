import { URL_APP } from "@compostela/core";
import { CaminoAnimado } from "@/components/CaminoAnimado";
import css from "@/components/CaminoAnimado.module.css";
import { Cookies, RUTA_COOKIES } from "@/components/Cookies";
import { Ficha } from "@/components/Ficha";
import { Simbolo } from "@/components/Simbolo";
import Link from "next/link";
import { EnlacesRutas, RUTA_COMPANEROS } from "@/vistas/Companeros";
import { RUTA_QUE_ES, queEs } from "@/vistas/QueEs";
import { SelectorIdioma } from "@/components/SelectorIdioma";
import { enlace, traductor, type Idioma } from "@/i18n";
import { fichaYagora } from "@/lib/fichas";
import { datosCamino, globosCamino, lugaresCamino, pasos, seguridad } from "@/lib/portada";
import { FOTOS_PUEBLOS, urlLicencia } from "@/lib/fotos-pueblos";
import { C, fontBody, fontDisplay, fontEditorial } from "@/lib/tokens";

/**
 * Portada del tema «pincelada»: piedra clara, tinta azul y el Camino Francés que
 * se pinta de amarillo al bajar. El azul de fondo solo va en el logo. La app de verdad (cuentas, Descubre, chat y grupos) es la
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

/** Un texto del recorrido. */
function Tramo({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <>
      <h2 className={css.titulo} style={fontDisplay}>
        {titulo}
      </h2>
      <p className={css.frase} style={fontEditorial}>
        {texto}
      </p>
    </>
  );
}

export function PortadaFlecha({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  const PASOS = pasos(t);
  const SEGURIDAD = seguridad(t);
  const a = (ruta: string) => enlace(idioma, ruta);
  const MENU: [string, string][] = [
    [RUTA_COMPANEROS, t("Buscar compañeros")],
    ["/caminos", t("Caminos y etapas")],
    ["/planificar", t("Planificar")],
    ["/normas", t("Seguridad")],
  ];
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1 overflow-x-clip">
      <Cookies idioma={idioma} />
      {/* Explica a buscadores e IA qué es Yagora (y el nombre del sitio a Google). */}
      <Ficha datos={fichaYagora(idioma, queEs(t))} />
      <div className="relative">
        <header className="absolute z-10 inset-x-0 top-0 max-w-6xl mx-auto px-6 py-4 flex gap-4 items-center justify-between">
          <span className="flex items-center gap-3" style={{ ...fontDisplay, fontSize: 22, letterSpacing: 1 }}>
            <Simbolo tam={34} />
            YAGORA
          </span>
          <nav className="flex gap-4 lg:gap-6 items-center" style={{ fontSize: 15 }} aria-label={t("Principal")}>
            {MENU.map(([ruta, texto]) => (
              <Link key={ruta} href={a(ruta)} className="max-lg:hidden" style={{ color: C.text }}>
                {texto}
              </Link>
            ))}
            <details className="selector-idioma relative lg:hidden">
              <summary className="cursor-pointer list-none py-2 font-bold">{t("Menú")}</summary>
              <ul className="absolute right-0 top-full p-2 min-w-52 shadow-lg" style={{ background: C.card }}>
                {MENU.map(([ruta, texto]) => (
                  <li key={ruta}>
                    <Link href={a(ruta)} className="block px-3 py-3" style={{ color: C.text }}>
                      {texto}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
            <SelectorIdioma idioma={idioma} ruta="/" color={C.text} fondo={C.card} />
            <a href={URL_APP} className="max-sm:hidden" style={{ background: C.gold, color: C.onGold, padding: "10px 18px", fontWeight: 700 }}>
              {t("Abrir la app")}
            </a>
          </nav>
        </header>
        <CaminoAnimado
          datos={datosCamino()}
          lugares={lugaresCamino(t)}
          globos={globosCamino()}
          altura={t("{n} m de altura")}
          descripcion={t("Una persona recorre el perfil del Camino Francés. Por el camino se le une más gente y llegan en compañía a Santiago.")}
          idioma={idioma}
        >
          <div>
            <h1 className={css.grande} style={fontDisplay}>
              {t("Encuentra con quién hacer el Camino")}
            </h1>
            <p className={css.frase} style={fontEditorial}>
              {t("Peregrinos y grupos de tu misma ruta, que salen las mismas semanas y caminan a tu ritmo.")}
            </p>
            <div className="mt-5">
              <BotonApp texto={t("Sigue la flecha")} />
            </div>
          </div>
          <Tramo titulo={t("Sales a tu aire")} texto={t("El primer día se cruza el Pirineo. Nadie te obliga a hacerlo en grupo.")} />
          <Tramo titulo={t("Alguien va a tu ritmo")} texto={t("Ves quién sale tus mismas semanas. Si los dos queréis, conectáis.")} />
          <Tramo
            titulo={t("La Meseta se hace más corta hablando")}
            texto={t("Chateáis, quedáis en el siguiente pueblo o seguís cada cual por su lado.")}
          />
          <Tramo titulo={t("Ya sois un grupo")} texto={t("Únete a uno con plazas libres o crea el tuyo antes de subir a O Cebreiro.")} />
          <div>
            <Tramo titulo={t("Llegáis en compañía")} texto={t("Gratis y sin anuncios.")} />
            <div className="mt-5">
              <BotonApp texto={t("Abrir la app")} />
            </div>
          </div>
        </CaminoAnimado>
      </div>

      <div
        style={{
          ...fontDisplay,
          background: C.gold,
          color: C.onGold,
          fontSize: "clamp(28px, 3.6vw, 44px)",
          letterSpacing: 1,
          padding: "20px 0",
          transform: "rotate(-1.5deg)",
          margin: "34px -40px 0",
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
          <p style={{ fontSize: 14, color: C.textDim }}>{t("Funciona en el navegador del móvil. Pronto en las tiendas.")}</p>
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
            <Link href={a(RUTA_QUE_ES)} style={{ color: C.sky }}>
              {t("Qué es Yagora")}
            </Link>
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
        <p className="max-w-6xl mx-auto px-6 pb-8" style={{ fontSize: 13, color: C.textDim }}>
          {t(
            "El dibujo es una ilustración: las personas no son reales. Kilómetros y alturas aproximados del Camino Francés. Recorrido © colaboradores de OpenStreetMap (ODbL). Alturas: Mapzen, USGS y Copernicus, financiado por la Unión Europea.",
          )}
        </p>
        <details className="max-w-6xl mx-auto px-6 pb-8" style={{ fontSize: 13, color: C.textDim }}>
          <summary style={{ cursor: "pointer", paddingBlock: 8 }}>{t("Autoría de las fotos")}</summary>
          <p>{t("Fotos de Wikimedia Commons, recortadas. Cada una conserva su licencia Creative Commons.")}</p>
          <ul className="mt-2" style={{ columns: "260px", lineHeight: 1.9 }}>
            {FOTOS_PUEBLOS.map((f) => (
              <li key={f.pueblo}>
                <a href={f.pagina} style={{ color: C.sky }}>
                  {f.pueblo}
                </a>
                {" · "}
                {f.autoria}
                {" · "}
                <a href={urlLicencia(f.licencia)} rel="license" style={{ color: C.sky }}>
                  CC {f.licencia}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </footer>
    </main>
  );
}
