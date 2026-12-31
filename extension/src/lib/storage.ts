/** Almacén de la extensión. En la vista previa web no existe y se usa el del navegador. */
const area = globalThis.chrome?.storage?.local;

export const storage = {
  async getItem(key: string): Promise<string | null> {
    if (!area) return localStorage.getItem(key);
    const value = (await area.get(key))[key];
    return typeof value === 'string' ? value : null;
  },
  async setItem(key: string, value: string): Promise<void> {
    if (area) await area.set({ [key]: value });
    else localStorage.setItem(key, value);
  },
  async removeItem(key: string): Promise<void> {
    if (area) await area.remove(key);
    else localStorage.removeItem(key);
  },
};
