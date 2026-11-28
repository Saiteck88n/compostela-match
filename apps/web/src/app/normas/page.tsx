import type { Metadata } from "next";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export const metadata: Metadata = {
  title: "Normas de la comunidad · Compostela Match",
  description: "Cómo cuidamos entre todos una comunidad segura para hacer el Camino acompañado.",
};

const NORMAS: { titulo: string; texto: string }[] = [
  {
    titulo: "Solo mayores de 18 años",
    texto:
      "Compostela Match es para adultos. Si crees que alguien es menor de edad, denúncialo con el motivo «posible menor»: su perfil se oculta al momento hasta que lo revisemos.",
  },
  {
    titulo: "Compañía, no citas",
    texto:
      "Esto es para encontrar con quién caminar. Nada de mensajes sexuales, insinuaciones no deseadas ni insistir cuando alguien no responde.",
  },
  {
    titulo: "Sé tú",
    texto:
      "Usa una foto tuya y reciente, y no te hagas pasar por otra persona. Los perfiles falsos se eliminan.",
  },
  {
    titulo: "Respeto siempre",
    texto:
      "Ni acoso, ni insultos, ni discriminación por origen, religión, género, orientación, edad o discapacidad. Tampoco amenazas ni contenido violento.",
  },
  {
    titulo: "Nada de venderte cosas",
    texto: "No se permite publicidad, spam, captación para negocios ni pedir dinero.",
  },
  {
    titulo: "Cuida tu seguridad",
    texto:
      "Queda la primera vez en sitios públicos y concurridos: un albergue, una plaza, el propio Camino. Cuéntale a alguien de confianza con quién caminas. No compartas tu ubicación exacta ni datos bancarios. En una emergencia, llama al 112.",
  },
  {
    titulo: "Bloquea y denuncia",
    texto:
      "Si algo no te gusta, bloquea: dejaréis de veros los dos. Si alguien incumple estas normas, denúncialo. Revisamos las denuncias y podemos ocultar o eliminar cuentas. Las denuncias falsas también incumplen las normas.",
  },
];

export default function Normas() {
  return (
    <main style={{ ...fontBody, background: C.bg, minHeight: "100vh" }}>
      <div className="max-w-md mx-auto px-6 pt-10 pb-16">
        <p style={{ fontSize: 12, letterSpacing: 2, color: C.sky, fontWeight: 800 }}>
          EL CAMINO SE COMPARTE
        </p>
        <h1 style={{ ...fontDisplay, fontSize: 28, color: C.text, marginTop: 4 }}>
          Normas de la comunidad
        </h1>
        <p style={{ fontSize: 14, color: C.textDim, marginTop: 8, lineHeight: 1.5 }}>
          Compostela Match sirve para hacer el Camino acompañado. Para que todo el mundo se sienta
          seguro, quien use la app acepta estas normas.
        </p>
        <ol className="mt-6 space-y-5">
          {NORMAS.map((n, i) => (
            <li
              key={n.titulo}
              className="rounded-2xl p-4"
              style={{ background: C.card, border: `1.5px solid ${C.line}` }}
            >
              <h2 style={{ ...fontDisplay, fontSize: 17, color: C.text }}>
                {i + 1}. {n.titulo}
              </h2>
              <p style={{ fontSize: 14, color: C.text, marginTop: 6, lineHeight: 1.55 }}>{n.texto}</p>
            </li>
          ))}
        </ol>
        <p style={{ fontSize: 12.5, color: C.textDim, marginTop: 24 }}>
          Última actualización: noviembre de 2026.
        </p>
      </div>
    </main>
  );
}
