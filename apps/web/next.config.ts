import { mkdirSync, writeFileSync } from "node:fs";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * CSP sin nonces: la app es estática y no carga nada de terceros. Cuando entre
 * el backend (Supabase) habrá que añadir su dominio a connect-src e img-src.
 */
const csp = [
  "default-src 'self'",
  // Cloudflare Web Analytics (sin cookies) inyecta su contador desde aquí.
  `script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La foto se elige con <input type="file">, no hace falta acceso directo a la cámara.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

/**
 * En Cloudflare (Pages pone CF_PAGES=1; Workers Builds, WORKERS_CI=1; o a mano
 * EXPORTAR_ESTATICA=1) la web se publica como
 * ficheros estáticos: todas las páginas se generan al compilar. Las cabeceras
 * de seguridad van entonces en public/_headers, que se escribe aquí para que
 * no haya dos copias que mantener. En Vercel y en local, como siempre.
 */
const estatica = ["CF_PAGES", "WORKERS_CI", "EXPORTAR_ESTATICA"].some((v) => process.env[v] === "1");

if (estatica) {
  mkdirSync("public", { recursive: true });
  // Los ficheros de _next/static llevan una huella en el nombre: nunca cambian.
  const lineas = securityHeaders.map((h) => `  ${h.key}: ${h.value}`).join("\n");
  writeFileSync("public/_headers", `/*\n${lineas}\n\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // El núcleo compartido se publica como TypeScript sin compilar.
  transpilePackages: ["@compostela/core"],
  ...(estatica
    ? { output: "export" as const }
    : {
        async headers() {
          return [{ source: "/(.*)", headers: securityHeaders }];
        },
        // La dirección antigua de Vercel lleva a la nueva (www.yagora.app).
        async redirects() {
          return [
            {
              source: "/:ruta*",
              has: [{ type: "host" as const, value: "compostela-match.vercel.app" }],
              destination: "https://www.yagora.app/:ruta*",
              permanent: true,
            },
          ];
        },
      }),
};

export default nextConfig;
