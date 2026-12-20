import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas de extremo a extremo de la app móvil (destino web de Expo).
 *
 * - Proyecto "local": la app sin servidor (modo local). Corre siempre.
 * - Proyecto "servidor": la app contra un Supabase local con buzón de pruebas
 *   (Mailpit). Solo corre si E2E_SUPABASE_URL y E2E_SUPABASE_KEY están
 *   definidas (en el CI, tras `supabase start`).
 *
 * Cada proyecto usa su propia compilación estática para que las variables de
 * entorno de uno no se cuelen en el otro.
 */
const conServidor = Boolean(process.env.E2E_SUPABASE_URL && process.env.E2E_SUPABASE_KEY);
const exportar = (salida: string) =>
  `npm run --prefix ../apps/mobile export:web -- --output-dir ../../e2e/${salida} --clear && node ../apps/mobile/scripts/lista-sin-conexion.mjs ${salida}`;

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    ...devices["Pixel 7"],
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "local", testMatch: /local\.spec\.ts/, use: { baseURL: "http://127.0.0.1:8090" } },
    ...(conServidor
      ? [{ name: "servidor", testMatch: /servidor\.spec\.ts/, use: { baseURL: "http://127.0.0.1:8091" } }]
      : []),
  ],
  webServer: [
    {
      command: `${exportar(".web-local")} && node servir.mjs .web-local 8090`,
      url: "http://127.0.0.1:8090",
      timeout: 300_000,
      reuseExistingServer: false,
      // Vacías a propósito: la app arranca en modo local aunque exista .env.local.
      env: { EXPO_PUBLIC_SUPABASE_URL: "", EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "", EXPO_PUBLIC_TURNSTILE_SITE_KEY: "" },
    },
    ...(conServidor
      ? [
          {
            command: `${exportar(".web-servidor")} && node servir.mjs .web-servidor 8091`,
            url: "http://127.0.0.1:8091",
            timeout: 300_000,
            reuseExistingServer: false,
            env: {
              EXPO_PUBLIC_SUPABASE_URL: process.env.E2E_SUPABASE_URL ?? "",
              EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.E2E_SUPABASE_KEY ?? "",
              // Clave de pruebas de Cloudflare: el captcha siempre aprueba.
              EXPO_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
            },
          },
        ]
      : []),
  ],
});
