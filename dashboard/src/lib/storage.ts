import type { KeyValueStorage } from '@nylo/session';

export const SESSION_KEY = 'nylo-session';

export const storage: KeyValueStorage = {
  async getItem(key) {
    return localStorage.getItem(key);
  },
  async setItem(key, value) {
    localStorage.setItem(key, value);
  },
  async removeItem(key) {
    localStorage.removeItem(key);
  },
};
