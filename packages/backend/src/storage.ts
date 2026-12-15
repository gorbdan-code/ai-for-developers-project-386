// In-memory storage stub for the app skeleton. Choosing a database is deferred
// to the next step; the app starts without one.
export interface Storage {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  delete(key: string): boolean;
  clear(): void;
}

export class InMemoryStorage implements Storage {
  readonly #entries = new Map<string, unknown>();

  get(key: string): unknown {
    return this.#entries.get(key);
  }

  set(key: string, value: unknown): void {
    this.#entries.set(key, value);
  }

  delete(key: string): boolean {
    return this.#entries.delete(key);
  }

  clear(): void {
    this.#entries.clear();
  }
}

export const storage: Storage = new InMemoryStorage();
