import type { Cache } from "./Cache";

interface CacheEntry {
  key: string;
  value: unknown;
  expiration: number | null; // timestamp in ms, null for infinite
  prev: CacheEntry | null;
  next: CacheEntry | null;
}

export class InMemoryCache implements Cache {
  private capacity: number;
  private cache: Map<string, CacheEntry>;
  private head: CacheEntry | null = null;
  private tail: CacheEntry | null = null;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.cache = new Map();
  }

  async get(key: string): Promise<unknown> {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (this.isExpired(entry)) {
      this.cache.delete(key);
      this.removeNode(entry);
      return undefined;
    }
    // Move to front
    this.removeNode(entry);
    this.addToFront(entry);
    return entry.value;
  }

  async set(key: string, value: unknown, ttlMs?: number): Promise<void> {
    const existing = this.cache.get(key);
    if (existing) {
      existing.value = value;
      existing.expiration = ttlMs ? Date.now() + ttlMs : null;
      this.removeNode(existing);
      this.addToFront(existing);
      return;
    }

    const newEntry: CacheEntry = {
      key,
      value,
      expiration: ttlMs ? Date.now() + ttlMs : null,
      prev: null,
      next: null,
    };

    if (this.cache.size >= this.capacity) {
      this.evict();
    }

    this.cache.set(key, newEntry);
    this.addToFront(newEntry);
  }

  async memo<T>(key: string, fn: () => T | Promise<T>, ttlMs?: number): Promise<T> {
    const cached = await this.get(key);
    if (cached !== undefined) {
      return cached as T;
    }
    const value = await fn();
    await this.set(key, value, ttlMs);
    return value;
  }

  async delete(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;
    this.cache.delete(key);
    this.removeNode(entry);
    return true;
  }

  async clear(): Promise<void> {
    this.cache.clear();
    this.head = null;
    this.tail = null;
  }

  async size(): Promise<number> {
    return this.cache.size;
  }

  private removeNode(node: CacheEntry): void {
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }
    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }
  }

  private addToFront(node: CacheEntry): void {
    node.next = this.head;
    node.prev = null;
    if (this.head) {
      this.head.prev = node;
    }
    this.head = node;
    if (!this.tail) {
      this.tail = node;
    }
  }

  private evict(): void {
    if (this.tail) {
      this.cache.delete(this.tail.key);
      this.removeNode(this.tail);
    }
  }

  private isExpired(entry: CacheEntry): boolean {
    return entry.expiration !== null && Date.now() > entry.expiration;
  }
}