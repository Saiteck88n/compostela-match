import { gcm } from "@noble/ciphers/aes.js";
import { randomBytes, utf8ToBytes, bytesToUtf8 } from "@noble/ciphers/utils.js";
import { describe, expect, it } from "vitest";

// Comprueba las propiedades del cifrado que usa AlmacenSeguro (AES-256-GCM).
describe("AES-256-GCM para la sesión", () => {
  const clave = randomBytes(32);
  const sesion = JSON.stringify({ access_token: "x".repeat(900), refresh_token: "y" });

  it("cifra y descifra", () => {
    const nonce = randomBytes(12);
    const c = gcm(clave, nonce).encrypt(utf8ToBytes(sesion));
    expect(bytesToUtf8(gcm(clave, nonce).decrypt(c))).toBe(sesion);
  });

  it("detecta cualquier manipulación", () => {
    const nonce = randomBytes(12);
    const c = gcm(clave, nonce).encrypt(utf8ToBytes(sesion));
    c[5] ^= 1;
    expect(() => gcm(clave, nonce).decrypt(c)).toThrow();
  });

  it("con otra clave no se puede leer", () => {
    const nonce = randomBytes(12);
    const c = gcm(clave, nonce).encrypt(utf8ToBytes(sesion));
    expect(() => gcm(randomBytes(32), nonce).decrypt(c)).toThrow();
  });
});
