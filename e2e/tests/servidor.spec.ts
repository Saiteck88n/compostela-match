import { expect, test, type Page } from "@playwright/test";
import { completarBienvenida } from "./ayudas";

// Modo servidor: la app contra un Supabase local. Los emails no salen a
// internet: los recoge Mailpit, el buzón de pruebas de Supabase.

const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";

/** Espera el último código de 6 dígitos enviado a `email`. */
async function leerCodigo(email: string, despuesDe: number): Promise<string> {
  for (let intento = 0; intento < 30; intento++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages = [] } = (await r.json()) as { messages?: { ID: string; Created: string }[] };
    const nuevo = messages.find((m) => new Date(m.Created).getTime() >= despuesDe - 2000);
    if (nuevo) {
      const m = (await (await fetch(`${MAILPIT}/api/v1/message/${nuevo.ID}`)).json()) as {
        Subject: string;
        Text: string;
        HTML: string;
      };
      expect(m.Subject).toBe("Tu código de Compostela Match");
      const codigo = (m.Text || m.HTML).match(/\b(\d{6})\b/)?.[1];
      if (codigo) return codigo;
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error(`No ha llegado el código a ${email}`);
}

async function entrar(page: Page, email: string) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByLabel("Email").fill(email);
  const enviadoEn = Date.now();
  await page.getByRole("button", { name: "Enviarme el código" }).click();
  await expect(page.getByText("Mira tu correo")).toBeVisible();
  await page.getByLabel("Código de verificación").fill(await leerCodigo(email, enviadoEn));
  await page.getByRole("button", { name: "Entrar" }).click();
}

const emailUnico = (prefijo: string) => `${prefijo}-${Date.now()}@test.compostela.local`;

test("un código incorrecto no deja entrar", async ({ page }) => {
  const email = emailUnico("codigo-malo");
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Enviarme el código" }).click();
  await page.getByLabel("Código de verificación").fill("000000");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText(/El código no es correcto o ha caducado/)).toBeVisible();
  await expect(page).toHaveURL(/\/entrar$/);
});

test("alta completa, sesión persistente, exportar datos y borrar la cuenta", async ({ page }) => {
  const email = emailUnico("peregrino");
  const usuario = `peregrino_${Date.now() % 1_000_000}`;

  // 1. Entrar con código y completar el perfil (foto incluida).
  await entrar(page, email);
  await expect(page).toHaveURL(/\/bienvenida$/);
  await completarBienvenida(page, { usuario, legal: true });

  // 2. La sesión y el perfil sobreviven a una recarga: vienen del servidor.
  await page.reload();
  await expect(page.getByText(new RegExp(`${usuario}, 30`))).toBeVisible({ timeout: 20_000 });
  // La foto se sirve desde el bucket privado con una URL firmada y nombre aleatorio.
  await expect(page.getByRole("img", { name: `Foto de ${usuario}` })).toHaveAttribute(
    "src",
    /\/storage\/v1\/object\/sign\/fotos\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg\?token=/,
  );

  // 3. Un cambio en una pestaña se guarda solo en el servidor.
  await page.getByRole("button", { name: "Bicicleta" }).first().click();
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("button", { name: "Bicicleta" }).first()).toHaveAttribute("aria-selected", "true");

  // 4. Derecho de acceso: descargar mis datos.
  const descarga = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar mis datos" }).click();
  const fichero = await descarga;
  const datos = JSON.parse(await (await fichero.createReadStream()).toArray().then((b) => Buffer.concat(b).toString()));
  expect(datos.perfil.usuario).toBe(usuario);
  expect(datos.cuenta.email).toBe(email);
  expect(datos.consentimientos.map((c: { tipo: string }) => c.tipo).sort()).toEqual(["privacidad", "terminos"]);

  // 5. Derecho de supresión: borrar la cuenta devuelve a la pantalla de entrar.
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
  await expect(page).toHaveURL(/\/entrar$/, { timeout: 20_000 });

  // 6. Volver a entrar con el mismo email: la cuenta es nueva, sin perfil.
  await entrar(page, email);
  await expect(page).toHaveURL(/\/bienvenida$/);
});

test("el nombre de usuario no se puede repetir", async ({ browser }) => {
  const usuario = `repetido_${Date.now() % 1_000_000}`;
  const a = await browser.newPage();
  await entrar(a, emailUnico("primero"));
  await completarBienvenida(a, { usuario, legal: true });
  await a.close();

  const b = await browser.newPage();
  await entrar(b, emailUnico("segundo"));
  await expect(b).toHaveURL(/\/bienvenida$/);
  // Mismo nombre con otras mayúsculas: la base de datos lo rechaza.
  await expect(
    completarBienvenida(b, { usuario: usuario.toUpperCase(), legal: true }),
  ).rejects.toThrow();
  await expect(b.getByText("Ese nombre de usuario ya está cogido. Prueba con otro.")).toBeVisible();
});
