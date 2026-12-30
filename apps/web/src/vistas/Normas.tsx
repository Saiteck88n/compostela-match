import type { Metadata } from "next";
import { Cabecera } from "@/components/Cabecera";
import { alternativas, traductor, type Idioma, type T } from "@/i18n";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export function metadatosNormas(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return {
    title: t("Normas de la comunidad · Yagora"),
    description: t("Cómo cuidamos entre todos una comunidad segura para hacer el Camino acompañado."),
    alternates: alternativas(idioma, "/normas"),
  };
}

function normas(t: T): { titulo: string; texto: string }[] {
  return [
    {
      titulo: t("Solo mayores de 18 años"),
      texto: t(
        "Yagora es para adultos. Si crees que alguien es menor de edad, denúncialo con el motivo «posible menor»: su perfil se oculta al momento hasta que lo revisemos.",
      ),
    },
    {
      titulo: t("Respeto y consentimiento"),
      texto: t(
        "Nada de mensajes sexuales ni insinuaciones que la otra persona no quiera. Si alguien no responde o dice que no, no insistas.",
      ),
    },
    {
      titulo: t("Sé tú"),
      texto: t("Usa una foto tuya y reciente, y no te hagas pasar por otra persona. Los perfiles falsos se eliminan."),
    },
    {
      titulo: t("Fotos para todo el mundo"),
      texto: t(
        "Nada de desnudos ni de imágenes sexuales o violentas, tampoco en la foto de un grupo. Si alguien las denuncia, pueden dejar de verse hasta que las revisemos. Si se confirma, las quitamos y podemos cerrar la cuenta.",
      ),
    },
    {
      titulo: t("Respeto siempre"),
      texto: t(
        "Ni acoso, ni insultos, ni discriminación por origen, religión, género, orientación, edad o discapacidad. Tampoco amenazas ni contenido violento.",
      ),
    },
    {
      titulo: t("Nada de venderte cosas"),
      texto: t("No se permite publicidad, spam, captación para negocios ni pedir dinero."),
    },
    {
      titulo: t("Cuida tu seguridad"),
      texto: t(
        "Queda la primera vez en sitios públicos y concurridos: un albergue, una plaza, el propio Camino. Cuéntale a alguien de confianza con quién caminas. No compartas tu ubicación exacta ni datos bancarios. En una emergencia, llama al 112.",
      ),
    },
    {
      titulo: t("Bloquea y denuncia"),
      texto: t(
        "Si algo no te gusta, bloquea: dejaréis de veros los dos. Si alguien incumple estas normas, denúncialo. Revisamos las denuncias y podemos ocultar o eliminar cuentas. Las denuncias falsas también incumplen las normas.",
      ),
    },
  ];
}

export function Normas({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  return (
    <main style={{ ...fontBody, background: C.bg, minHeight: "100vh" }}>
      <div className="max-w-md mx-auto px-6 pt-10 pb-16">
        <Cabecera idioma={idioma} ruta="/normas" />
        <h1 style={{ ...fontDisplay, fontSize: 28, color: C.text, marginTop: 28 }}>{t("Normas de la comunidad")}</h1>
        <p style={{ fontSize: 14, color: C.textDim, marginTop: 8, lineHeight: 1.5 }}>
          {t(
            "Yagora sirve para hacer el Camino acompañado. Para que todo el mundo se sienta seguro, quien use la app acepta estas normas.",
          )}
        </p>
        <ol className="mt-6 space-y-5">
          {normas(t).map((n, i) => (
            <li key={i} className="rounded-2xl p-4" style={{ background: C.card, border: `1.5px solid ${C.line}` }}>
              <h2 style={{ ...fontDisplay, fontSize: 17, color: C.text }}>
                {i + 1}. {n.titulo}
              </h2>
              <p style={{ fontSize: 14, color: C.text, marginTop: 6, lineHeight: 1.55 }}>{n.texto}</p>
            </li>
          ))}
        </ol>
        <p style={{ fontSize: 12.5, color: C.textDim, marginTop: 24 }}>{t("Última actualización: diciembre de 2026.")}</p>
      </div>
    </main>
  );
}
