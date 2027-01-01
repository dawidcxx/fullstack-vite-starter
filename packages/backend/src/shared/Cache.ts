export const Cache = Symbol("Cache");

export interface Cache {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, ttlMs?: number): Promise<void>;
  memo<T>(key: string, fn: () => T | Promise<T>, ttlMs?: number): Promise<T>;
  delete(key: string): Promise<boolean>;
  clear(): Promise<void>;
  size(): Promise<number>;
}