// Mobil (iOS/Android): oturum jetonları expo-secure-store ile şifreli saklanır.
// SecureStore değer başına ~2 KB sınırı olduğu için uzun değerler parçalara bölünür.
import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 1800;

const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const base = safeKey(key);
    const countRaw = await SecureStore.getItemAsync(`${base}__count`);
    if (countRaw === null) return null;
    const count = Number(countRaw);
    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(`${base}__${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const base = safeKey(key);
    await secureStorage.removeItem(key);
    const count = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));
    for (let i = 0; i < count; i += 1) {
      await SecureStore.setItemAsync(`${base}__${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
    }
    await SecureStore.setItemAsync(`${base}__count`, String(count));
  },
  async removeItem(key: string): Promise<void> {
    const base = safeKey(key);
    const countRaw = await SecureStore.getItemAsync(`${base}__count`);
    const count = countRaw === null ? 0 : Number(countRaw);
    for (let i = 0; i < count; i += 1) {
      await SecureStore.deleteItemAsync(`${base}__${i}`);
    }
    await SecureStore.deleteItemAsync(`${base}__count`);
  },
};
