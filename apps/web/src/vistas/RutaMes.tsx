import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { Migas } from "@/components/Migas";
import { enlace, soloEn, traductor, type Idioma } from "@/i18n";
import { buscarRuta, formatKm, textosRuta } from "@/lib/caminos";
import { calorDeRuta, tiempoDeRuta } from "@/lib/clima";
import { MESES, diaCorto, esMes, idiomasIndexables, llegadaAproximada, lunesDelMes, nombreMes, temporada } from "@/lib/meses";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export const rutaMes = (rutaId: string, mes: string) => `/caminos/${rutaId}/mes/${mes}`;

export function metadatosRutaMes(idioma: Idioma, rutaId: string, mes: string): Metadata {
  const r = buscarRuta(rutaId);
  if (!r || !esMes(mes)) return {};
  const t = traductor(idioma);
  const { nombre } = textosRuta(idioma, r.ruta);
  const cuando = nombreMes(idioma, mes);
  return {
    title: t("{ruta} en {mes}: tiempo, salidas y compañía", { ruta: nombre, mes: cuando }),
    description: t(
      "¿Haces el {ruta} en {mes}? Mira el tiempo normal, cuándo llegarías y encuentra peregrinos que salen tu misma semana.",
      { ruta: nombre, mes: cuando },
    ),
    ...soloEn(idiomasIndexables(r.ruta.id), idioma, rutaMes(r.ruta.id, mes)),
  };
}

export function PaginaRutaMes({ idioma, rutaId, mes }: { idioma: Idioma; rutaId: string; mes: string }) {
  const r = buscarRuta(rutaId);
  if (!r || !esMes(mes)) notFound();
  const t = traductor(idioma);
  const { ruta, etapas } = r;
  const { nombre } = textosRuta(idioma, ruta);
  const cuando = nombreMes(idioma, mes);
  const tempo = temporada(ruta.id, mes);
  const tiempo = tiempoDeRuta(ruta.id, mes);
  const calor = calorDeRuta(ruta.id, mes);
  const grados = (n: number) => `${Math.round(n)}\u00a0°C`;
  const celda = { padding: "10px 10px", borderTop: `1px solid ${C.line}` };
  const lunes = lunesDelMes(mes);

  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <Migas
        idioma={idioma}
        pasos={[
          { nombre: t("Caminos y etapas"), ruta: "/caminos" },
          { nombre, ruta: `/caminos/${ruta.id}` },
          { nombre: cuando, ruta: rutaMes(ruta.id, mes) },
        ]}
      />
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Cabecera
          idioma={idioma}
          ruta={rutaMes(ruta.id, mes)}
          volver={{ href: enlace(idioma, `/caminos/${ruta.id}`), texto: nombre }}
        />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 10, lineHeight: 1.1 }}>
          {t("{ruta} en {mes}", { ruta: nombre, mes: cuando })}
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 14 }}>
          {t(
            "Si vas a hacer el {ruta} en {mes}, en Yagora puedes encontrar a quien sale tu misma semana y camina a tu ritmo. Si los dos queréis caminar juntos, conectáis y habláis.",
            { ruta: nombre, mes: cuando },
          )}
        </p>

        {calor ? (
          <section className="rounded-2xl p-5 mt-6" style={{ background: C.goldSoft }}>
            <h2 style={{ ...fontDisplay, fontSize: 22 }}>{calor.nivel === "extremo" ? t("Calor extremo: mejor otro mes") : t("Cuidado con el calor")}</h2>
            <p style={{ lineHeight: 1.6, marginTop: 8 }}>
              {t("En {lugar}, la máxima normal de este mes es de {grados}, y en una ola de calor sube mucho más.", {
                lugar: calor.lugar,
                grados: grados(calor.maxima),
              })}{" "}
              {calor.nivel === "extremo"
                ? t("Varias guías desaconsejan esta ruta en julio y agosto, porque tiene tramos largos sin sombra ni agua. En primavera y en otoño se camina mucho mejor.")
                : null}
            </p>
            <p style={{ lineHeight: 1.6, marginTop: 8 }}>
              {t("Si vas, sal antes de que amanezca, lleva agua de sobra, no camines en las horas centrales y mira los avisos de AEMET.")}
            </p>
          </section>
        ) : null}

        <section className="rounded-2xl p-5 mt-6" style={{ background: C.card, border: `1px solid ${C.line}` }}>
          <h2 style={{ ...fontDisplay, fontSize: 22 }}>{t("Cómo es el Camino en {mes}", { mes: cuando })}</h2>
          <p style={{ lineHeight: 1.6, marginTop: 8 }}>
            {tempo === "alta"
              ? t("Temporada alta: es cuando más peregrinos caminan. En las etapas más concurridas conviene salir temprano o reservar albergue.")
              : tempo === "media"
                ? t("Temporada media: suele haber buen ambiente en el Camino sin los agobios del verano.")
                : tempo === "tranquila"
                  ? t("En esta ruta camina mucha menos gente que en el Camino Francés. Es más difícil coincidir, así que conviene buscar compañía con tiempo.")
                  : t("Temporada baja: hay menos gente y algunos albergues aún no han abierto. Es más difícil coincidir, así que conviene buscar compañía con tiempo.")}
          </p>
          <p style={{ lineHeight: 1.6, marginTop: 8 }}>
            {t("2027 es Año Santo Compostelano: se esperan más peregrinos que en un año normal.")}
          </p>
        </section>

        <h2 style={{ ...fontDisplay, fontSize: 26, marginTop: 34 }}>{t("Qué tiempo suele hacer")}</h2>
        <div
          className="mt-4 overflow-x-auto rounded-2xl"
          style={{ background: C.card, border: `1px solid ${C.line}` }}
          tabIndex={0}
          role="region"
          aria-label={t("Qué tiempo suele hacer")}
        >
          <table className="w-full text-left" style={{ fontSize: 15, borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ color: C.textDim, fontSize: 13 }}>
                {[t("Lugar"), t("Máxima"), t("Mínima"), t("Días de lluvia")].map((x) => (
                  <th key={x} scope="col" style={{ padding: "10px 10px" }}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tiempo.map((x) => (
                <tr key={x.lugar}>
                  <th scope="row" style={celda}>
                    {x.lugar}
                  </th>
                  <td style={celda}>{grados(x.maxima)}</td>
                  <td style={celda}>{grados(x.minima)}</td>
                  <td style={celda}>{x.lluvia < 1 ? "< 1" : Math.round(x.lluvia)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ color: C.textDim, fontSize: 13, marginTop: 10 }}>
          {t("Medias del mes entre 1981 y 2010, solo de la parte española. En los puertos de montaña hace más frío. Fuente: AEMET.")}
        </p>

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
