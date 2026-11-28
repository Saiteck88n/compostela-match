import AsyncStorage from "@react-native-async-storage/async-storage";
import * as aesjs from "aes-js";
import { getRandomBytes } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

/**
 * Almacén cifrado para la sesión de Supabase.
 *
 * El Keychain (iOS) y el Keystore (Android) solo admiten valores pequeños
 * (~2 KB) y una sesión es más grande. Así que guardamos en ellos solo una
 * clave AES-256 aleatoria por entrada, y la sesión cifrada con esa clave en
 * AsyncStorage. Sin acceso al Keychain/Keystore del móvil, lo guardado en
 * AsyncStorage no sirve para nada.
 */
export class AlmacenSeguro {
  private claveSegura(clave: string) {
    // SecureStore solo admite [A-Za-z0-9._-] en las claves.
    return `cm.${clave.replace(/[^A-Za-z0-9._-]/g, "_")}`;
  }

  private async cifrar(clave: string, valor: string): Promise<string> {
    const claveAes = getRandomBytes(32);
    const ctr = new aesjs.ModeOfOperation.ctr(claveAes, new aesjs.Counter(1));
    const cifrado = ctr.encrypt(aesjs.utils.utf8.toBytes(valor));
    await SecureStore.setItemAsync(this.claveSegura(clave), aesjs.utils.hex.fromBytes(claveAes), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    return aesjs.utils.hex.fromBytes(cifrado);
  }

  private async descifrar(clave: string, valor: string): Promise<string | null> {
    const claveHex = await SecureStore.getItemAsync(this.claveSegura(clave));
    if (!claveHex) return null;
    const ctr = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(claveHex), new aesjs.Counter(1));
    return aesjs.utils.utf8.fromBytes(ctr.decrypt(aesjs.utils.hex.toBytes(valor)));
  }

  async getItem(clave: string): Promise<string | null> {
    const cifrado = await AsyncStorage.getItem(clave);
    if (!cifrado) return null;
    try {
      return await this.descifrar(clave, cifrado);
    } catch {
      return null;
    }
  }

  async setItem(clave: string, valor: string): Promise<void> {
    // Clave nueva en cada escritura: nunca se reutiliza clave + contador.
    await AsyncStorage.setItem(clave, await this.cifrar(clave, valor));
  }

  async removeItem(clave: string): Promise<void> {
    await AsyncStorage.removeItem(clave);
    await SecureStore.deleteItemAsync(this.claveSegura(clave));
  }
}
