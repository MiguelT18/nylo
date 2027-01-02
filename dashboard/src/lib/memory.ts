import type { Account } from '@nylo/session';
import type { HistoryEntry, Monitor } from './monitors.ts';

export interface Loaded {
  account: Account;
  monitors: Monitor[];
  history: HistoryEntry[];
  now: number;
  /** Lo que se sabe por la lista, mientras llega el historial completo. */
  partial?: boolean;
}

/** Lo último que se cargó, para abrir una página al momento y ponerla al día después. */
export class Memory {
  #list: Loaded | null = null;
  #details = new Map<string, Loaded>();

  get(id: string | null): Loaded | null {
    if (id === null) return this.#list;
    const known = this.#details.get(id);
    if (known) return known;
    const monitor = this.#list?.monitors.find((one) => one.id === id);
    if (!this.#list || !monitor) return null;
    const history = this.#list.history.filter(({ monitorId }) => monitorId === id);
    return { ...this.#list, monitors: [monitor], history, partial: true };
  }

  set(id: string | null, loaded: Loaded) {
    if (id === null) {
      this.#list = loaded;
      return;
    }
    this.#details.set(id, loaded);
    const [monitor] = loaded.monitors;
    if (this.#list && monitor) {
      this.#list = { ...this.#list, monitors: this.#list.monitors.map((one) => (one.id === id ? monitor : one)) };
    }
  }

  /** Al eliminarlo no puede verse ni un momento más. */
  forget(id: string) {
    this.#details.delete(id);
    if (this.#list) this.#list = { ...this.#list, monitors: this.#list.monitors.filter((one) => one.id !== id) };
  }
}
