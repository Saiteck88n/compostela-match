import { useEffect, useLayoutEffect, useRef } from "react";
import { CLAVE_CAPTCHA, type PropsCaptcha } from "@/lib/captcha";

type Turnstile = {
  render: (el: HTMLElement, opciones: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let cargando: Promise<void> | null = null;

function cargarScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  cargando ??= new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      cargando = null;
      mal(new Error("captcha"));
    };
    document.head.appendChild(s);
  });
  return cargando;
}

/** Captcha de Turnstile en la web. */
export function Captcha({ alResolver, idioma }: PropsCaptcha) {
  const caja = useRef<HTMLDivElement>(null);
  const resolver = useRef(alResolver);
  useLayoutEffect(() => {
    resolver.current = alResolver;
  });

  useEffect(() => {
    let id: string | null = null;
    let vivo = true;
    cargarScript()
      .then(() => {
        if (!vivo || !caja.current || !window.turnstile) return;
        id = window.turnstile.render(caja.current, {
          sitekey: CLAVE_CAPTCHA,
          language: idioma,
          callback: (token: string) => resolver.current(token),
          "expired-callback": () => resolver.current(null),
          "error-callback": () => resolver.current(null),
        });
      })
      .catch(() => resolver.current(null));
    return () => {
      vivo = false;
      if (id && window.turnstile) window.turnstile.remove(id);
    };
  }, [idioma]);

  return <div ref={caja} style={{ display: "flex", justifyContent: "center", minHeight: 65 }} />;
}
