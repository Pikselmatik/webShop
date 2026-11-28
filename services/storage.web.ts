// Web: oturum tarayıcının localStorage alanında tutulur (SSR sırasında window yoktur).
const hasWindow = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    return hasWindow() ? window.localStorage.getItem(key) : null;
  },
  async setItem(key: string, value: string): Promise<void> {
    if (hasWindow()) window.localStorage.setItem(key, value);
  },
  async removeItem(key: string): Promise<void> {
    if (hasWindow()) window.localStorage.removeItem(key);
  },
};
