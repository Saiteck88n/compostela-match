import { expect, type Page } from "@playwright/test";

/** Fecha ISO dentro de N días (las fechas pasadas no se admiten). */
export function fechaDentroDe(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Hoy en España (la app y el servidor cuentan los días en Europe/Madrid). */
export function hoyEnEspana(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
}

/** Fecha de nacimiento de alguien que hoy cumple `anos` (cumplió ayer). */
export function nacidoHace(anos: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - anos);
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Genera una foto JPEG de prueba dentro del propio navegador. */
export async function fotoDePrueba(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 400;
    c.height = 300;
    const x = c.getContext("2d")!;
    x.fillStyle = "#C4573D";
    x.fillRect(0, 0, 400, 300);
    x.fillStyle = "#FFCC00";
    x.fillRect(150, 100, 100, 100);
    return c.toDataURL("image/jpeg", 0.9);
  });
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

const boton = (page: Page, nombre: string | RegExp) => page.getByRole("button", { name: nombre });

/**
 * Completa el asistente de bienvenida de principio a fin.
 * `legal`: marcar la casilla de términos (solo existe en modo servidor).
 */
export async function completarBienvenida(
  page: Page,
  /** `salida`: fecha de salida ISO (por defecto, dentro de 30 días). */
  opciones: { usuario: string; legal: boolean; ruta?: RegExp; salida?: string; genero?: "Mujer" | "Hombre" },
) {
  await expect(page.getByText("Quién eres", { exact: true })).toBeVisible();

  // Paso 1: foto, nombre, idiomas.
  const elegir = page.waitForEvent("filechooser");
  await boton(page, "Elegir foto").click();
  await (await elegir).setFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: await fotoDePrueba(page) });
  await expect(page.getByLabel("Tu foto de perfil")).toBeVisible();
  await page.getByLabel("Nombre de usuario").fill(opciones.usuario);
  await page.getByLabel("Fecha de nacimiento").fill(nacidoHace(30));
  if (opciones.genero) await page.getByRole("button", { name: opciones.genero, exact: true }).click();
  await expect(page.getByText(/^Falta/)).toHaveCount(0);
  await boton(page, "Siguiente").click();

  // Paso 2: ruta y fecha.
  await expect(page.getByText("Cómo caminas", { exact: true })).toBeVisible();
  if (opciones.ruta) await page.getByRole("radio", { name: opciones.ruta }).click();
  await page.getByLabel("Fecha de salida").fill(opciones.salida ?? fechaDentroDe(30));
  await expect(page.getByText(/^Falta/)).toHaveCount(0);
  await boton(page, "Siguiente").click();

  // Al cambiar de paso se vuelve arriba.
  await expect(page.getByText("Paso 3 de 4")).toBeInViewport();

  // Paso 3: descripción.
  await expect(page.getByText("Cómo eres", { exact: true })).toBeVisible();
  await page.getByLabel("Descripción").fill("Salgo temprano y me gusta parar a comer donde huela bien.");
  await boton(page, "Siguiente").click();

  // Paso 4: paradas y, en modo servidor, consentimiento legal.
  await expect(page.getByText("Qué buscas", { exact: true })).toBeVisible();
  await boton(page, "Comer").click();
  if (opciones.legal) {
    await expect(boton(page, /Empezar el Camino/)).toBeDisabled();
    await page.getByRole("radio", { name: /Acepto las normas de la comunidad/ }).click();
  }
  await boton(page, /Empezar el Camino/).click();

  // Ya dentro: se empieza en «Hoy»; el perfil (con tu foto, arriba) muestra el nombre elegido.
  await expect(page).toHaveURL(/\/hoy$/, { timeout: 20_000 });
  await irA(page, "perfil");
  await expect(page.getByText(new RegExp(`${opciones.usuario}, 30`))).toBeVisible({ timeout: 20_000 });
}

/** En el perfil: abre un grupo de ajustes («Mi viaje», «Sobre ti»…) si está cerrado. */
export async function abrirAjuste(page: Page, titulo: string) {
  const cabecera = page.getByRole("button", { name: titulo, exact: true });
  if ((await cabecera.getAttribute("aria-expanded")) !== "true") await cabecera.click();
  await expect(cabecera).toHaveAttribute("aria-expanded", "true");
}

/** Pulsa una pestaña de la barra de navegación inferior. */
export async function irA(page: Page, pestana: "hoy" | "perfil" | "ruta" | "descubre" | "chats" | "guia") {
  // El perfil no está en la barra: se abre con el avatar de la cabecera.
  if (pestana === "perfil") {
    await page.getByRole("button", { name: "Tu perfil" }).filter({ visible: true }).first().click();
  } else {
    // El perfil es una pantalla aparte, sin barra: se vuelve con «Volver».
    if (/\/perfil$/.test(page.url())) await page.getByRole("button", { name: /^(Volver|Back)$/ }).filter({ visible: true }).first().click();
    // La pestaña recuerda su sección (`?ver=grupos`): el enlace puede llevarla.
    await page.locator(`a[role="tab"][href^="/${pestana}"]`).click();
  }
  await expect(page).toHaveURL(new RegExp(`/${pestana}(\\?.*)?$`));
}

/** Abre una sección dentro de una pestaña: Descubre → Grupos, Chats → Privados… */
export async function irASeccion(page: Page, pestana: "descubre" | "chats", seccion: "Personas" | "Grupos" | "Privados") {
  await irA(page, pestana);
  // Las pestañas ya visitadas siguen en la página: se elige el selector de esta.
  const propia = pestana === "chats" ? "Privados" : "Personas";
  await page
    .getByRole("tablist")
    .filter({ has: page.getByRole("tab", { name: new RegExp(`^${propia}`) }) })
    .getByRole("tab", { name: new RegExp(`^${seccion}`) })
    .click();
}
