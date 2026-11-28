import AsyncStorage from "@react-native-async-storage/async-storage";
import { gcm } from "@noble/ciphers/aes.js";
import { bytesToHex, bytesToUtf8, hexToBytes, utf8ToBytes } from "@noble/ciphers/utils.js";
import { getRandomBytes } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

/**
 * Almacén cifrado para la sesión de Supabase.
 *
 * El Keychain (iOS) y el Keystore (Android) solo admiten valores pequeños
 * (~2 KB) y una sesión es más grande. Por eso guardamos en ellos solo una
 * clave AES-256 por entrada, y la sesión cifrada con AES-256-GCM en
 * AsyncStorage. GCM además autentica: si alguien altera lo guardado, el
 * descifrado falla en lugar de devolver datos manipulados.
 *
 * La clave de cada entrada se crea una vez y no cambia; cada escritura usa un
 * nonce aleatorio de 12 bytes que se guarda junto al texto cifrado
 * ("nonce:cifrado" en hex). Leer o crear la clave de una entrada va en cola:
 * si dos escrituras llegan a la vez la primera vez, ambas usan la misma clave.
 */
const VERSION = "v2";

export class AlmacenSeguro {
  /** Una cola por entrada: leer o crear su clave nunca se solapa. */
  private colas = new Map<string, Promise<unknown>>();

  private enCola<T>(nombre: string, tarea: () => Promise<T>): Promise<T> {
    const anterior = this.colas.get(nombre) ?? Promise.resolve();
    const siguiente = anterior.catch(() => {}).then(tarea);
    this.colas.set(nombre, siguiente);
    return siguiente;
  }

  private claveSegura(clave: string) {
    // SecureStore solo admite [A-Za-z0-9._-] en las claves.
    return `cm.${VERSION}.${clave.replace(/[^A-Za-z0-9._-]/g, "_")}`;
  }

  private claveAes(clave: string, crear: boolean): Promise<Uint8Array | null> {
    const nombre = this.claveSegura(clave);
    return this.enCola(nombre, async () => {
      const guardada = await SecureStore.getItemAsync(nombre);
      if (guardada) return hexToBytes(guardada);
      if (!crear) return null;
      const nueva = getRandomBytes(32);
      await SecureStore.setItemAsync(nombre, bytesToHex(nueva), {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
      return nueva;
    });
  }

  async getItem(clave: string): Promise<string | null> {
    const guardado = await AsyncStorage.getItem(clave);
    if (!guardado) return null;
    try {
      const [nonceHex, cifradoHex] = guardado.split(":");
      const key = await this.claveAes(clave, false);
      if (!key || !nonceHex || !cifradoHex) return null;
      return bytesToUtf8(gcm(key, hexToBytes(nonceHex)).decrypt(hexToBytes(cifradoHex)));
    } catch {
      // Formato antiguo, datos alterados o clave perdida: como si no hubiera
      // sesión. El usuario vuelve a entrar con su código.
      return null;
    }
  }

  async setItem(clave: string, valor: string): Promise<void> {
    const key = await this.claveAes(clave, true);
    const nonce = getRandomBytes(12);
    const cifrado = gcm(key!, nonce).encrypt(utf8ToBytes(valor));
    await AsyncStorage.setItem(clave, `${bytesToHex(nonce)}:${bytesToHex(cifrado)}`);
  }

  async removeItem(clave: string): Promise<void> {
    await AsyncStorage.removeItem(clave);
    await SecureStore.deleteItemAsync(this.claveSegura(clave));
  }
}
