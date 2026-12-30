import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { alternativas, enlace, traductor, type Idioma } from "@/i18n";
import { buscarRuta, formatKm, textosRuta } from "@/lib/caminos";
import { MESES, diaCorto, esMes, llegadaAproximada, lunesDelMes, nombreMes, temporada } from "@/lib/meses";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export const rutaMes = (rutaId: string, mes: string) => `/caminos/${rutaId}/mes/${mes}`;

export function metadatosRutaMes(idioma: Idioma, rutaId: string, mes: string): Metadata {
  const r = buscarRuta(rutaId);
  if (!r || !esMes(mes)) return {};
  const t = traductor(idioma);
  const { nombre } = textosRuta(idioma, r.ruta);
  const cuando = nombreMes(idioma, mes);
  return {
    title: t("Compañía para el {ruta} en {mes} · Yagora", { ruta: nombre, mes: cuando }),
    description: t(
      "¿Haces el {ruta} en {mes}? Encuentra peregrinos que salen tu misma semana, a tu ritmo, y caminad juntos. Gratis y sin anuncios.",
      { ruta: nombre, mes: cuando },
    ),
    alternates: alternativas(idioma, rutaMes(r.ruta.id, mes)),
  };
}

export function PaginaRutaMes({ idioma, rutaId, mes }: { idioma: Idioma; rutaId: string; mes: string }) {
  const r = buscarRuta(rutaId);
  if (!r || !esMes(mes)) notFound();
  const t = traductor(idioma);
  const { ruta, etapas } = r;
  const { nombre } = textosRuta(idioma, ruta);
  const cuando = nombreMes(idioma, mes);
  const tempo = temporada(mes);
  const lunes = lunesDelMes(mes);

  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Cabecera
          idioma={idioma}
          ruta={rutaMes(ruta.id, mes)}
          volver={{ href: enlace(idioma, `/caminos/${ruta.id}`), texto: nombre }}
        />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 10, lineHeight: 1.1 }}>
          {t("Caminar el {ruta} en {mes}", { ruta: nombre, mes: cuando })}
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 14 }}>
          {t(
            "Si vas a hacer el {ruta} en {mes}, en Yagora puedes encontrar a quien sale tu misma semana y camina a tu ritmo. Si los dos queréis caminar juntos, conectáis y habláis.",
            { ruta: nombre, mes: cuando },
          )}
        </p>

        <section className="rounded-2xl p-5 mt-6" style={{ background: C.card, border: `1px solid ${C.line}` }}>
          <h2 style={{ ...fontDisplay, fontSize: 22 }}>{t("Cómo es el Camino en {mes}", { mes: cuando })}</h2>
          <p style={{ lineHeight: 1.6, marginTop: 8 }}>
            {tempo === "alta"
              ? t("Temporada alta: es cuando más peregrinos caminan. En las etapas más concurridas conviene salir temprano o reservar albergue.")
              : tempo === "media"
                ? t("Temporada media: suele haber buen ambiente en el Camino sin los agobios del verano.")
                : t("Temporada baja: hay menos gente y algunos albergues aún no han abierto. Es más difícil coincidir, así que conviene buscar compañía con tiempo.")}
          </p>
          <p style={{ lineHeight: 1.6, marginTop: 8 }}>
            {t("2027 es Año Santo Compostelano: se esperan más peregrinos que en un año normal.")}
          </p>
        </section>

        <h2 style={{ ...fontDisplay, fontSize: 26, marginTop: 34 }}>{t("Salidas en {mes}", { mes: cuando })}</h2>
        <p style={{ color: C.textDim, marginTop: 6 }}>
          {t("{km} km en {n} etapas desde {desde}. A ritmo moderado (unos 23 km al día):", {
            km: formatKm(ruta.km, idioma),
            n: etapas.length,
            desde: ruta.desde,
          })}
        </p>
        <ul className="mt-4 grid gap-2">
          {lunes.map((l) => (
            <li
              key={l}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3"
              style={{ background: C.card, border: `1px solid ${C.line}` }}
            >
              <span style={{ fontWeight: 700 }}>{t("Semana del {fecha}", { fecha: diaCorto(idioma, l) })}</span>
              <span style={{ color: C.textDim, fontSize: 14 }}>
                {t("saliendo el lunes, llegas a Santiago hacia el {fecha}", {
                  fecha: diaCorto(idioma, llegadaAproximada(l, ruta.km)),
                })}
              </span>
            </li>
          ))}
        </ul>
        <p style={{ color: C.textDim, fontSize: 13, marginTop: 10 }}>
          {t("Cálculo orientativo: cada peregrino adapta las etapas a su ritmo y a los albergues.")}{" "}
          <Link href={enlace(idioma, `/caminos/${ruta.id}`)} style={{ color: C.sky, fontWeight: 700 }}>
            {t("Ver las etapas")}
          </Link>
        </p>

        <Cta
          idioma={idioma}
          titulo={t("¿Sales en {mes}? Encuentra con quién caminar", { mes: cuando })}
          texto={t(
            "Pon tu ruta y tu fecha y verás quién sale tus mismas semanas, a pie o en bici. Nadie ve tu email ni tu posición exacta.",
          )}
        />

        <h2 style={{ ...fontDisplay, fontSize: 20, marginTop: 34 }}>{t("Otros meses")}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {MESES.filter((m) => m !== mes).map((m) => (
            <li key={m}>
              <Link
                href={enlace(idioma, rutaMes(ruta.id, m))}
                className="inline-block rounded-full px-4 py-2"
                style={{ background: C.card, border: `1px solid ${C.line}`, fontWeight: 700, fontSize: 14 }}
              >
                {nombreMes(idioma, m)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
