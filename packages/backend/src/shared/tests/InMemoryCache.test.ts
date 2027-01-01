import { describe, expect, it } from "bun:test";
import { InMemoryCache } from "@/shared/InMemoryCache";

describe("InMemoryCache", () => {
  it("should store and retrieve values", async () => {
    const cache = new InMemoryCache(3);
    await cache.set("key1", "value1");
    await cache.set("key2", "value2");
    expect(await cache.get("key1")).toBe("value1");
    expect(await cache.get("key2")).toBe("value2");
  });

  it("should evict least recently used when capacity exceeded", async () => {
    const cache = new InMemoryCache(2);
    await cache.set("key1", "value1");
    await cache.set("key2", "value2");
    await cache.set("key3", "value3"); // should evict key1
    expect(await cache.get("key1")).toBeUndefined();
    expect(await cache.get("key2")).toBe("value2");
    expect(await cache.get("key3")).toBe("value3");
  });

  it("should update LRU order on get", async () => {
    const cache = new InMemoryCache(2);
    await cache.set("key1", "value1");
    await cache.set("key2", "value2");
    await cache.get("key1"); // key1 now most recent
    await cache.set("key3", "value3"); // should evict key2
    expect(await cache.get("key2")).toBeUndefined();
    expect(await cache.get("key1")).toBe("value1");
  });

  it("should handle TTL expiration", async () => {
    const cache = new InMemoryCache(3);
    await cache.set("key1", "value1", 100); // 100ms TTL
    expect(await cache.get("key1")).toBe("value1");
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(await cache.get("key1")).toBeUndefined();
  });

  it("should handle infinite TTL", async () => {
    const cache = new InMemoryCache(3);
    await cache.set("key1", "value1"); // no TTL
    expect(await cache.get("key1")).toBe("value1");
  });

  it("should delete entries", async () => {
    const cache = new InMemoryCache(3);
    await cache.set("key1", "value1");
    expect(await cache.delete("key1")).toBe(true);
    expect(await cache.get("key1")).toBeUndefined();
    expect(await cache.delete("key1")).toBe(false);
  });

  it("should clear all entries", async () => {
    const cache = new InMemoryCache(3);
    await cache.set("key1", "value1");
    await cache.set("key2", "value2");
    await cache.clear();
    expect(await cache.size()).toBe(0);
    expect(await cache.get("key1")).toBeUndefined();
  });

  it("should return correct size", async () => {
    const cache = new InMemoryCache(3);
    expect(await cache.size()).toBe(0);
    await cache.set("key1", "value1");
    expect(await cache.size()).toBe(1);
    await cache.set("key2", "value2");
    expect(await cache.size()).toBe(2);
  });

  it("should memoize async function results", async () => {
    const cache = new InMemoryCache(3);
    let callCount = 0;
    const expensiveFn = async () => {
      callCount++;
      return 42;
    };
    const result1 = await cache.memo("key1", expensiveFn);
    expect(result1).toBe(42);
    expect(callCount).toBe(1);
    expect(await cache.get("key1")).toBe(42);
    const result2 = await cache.memo("key1", expensiveFn);
    expect(result2).toBe(42);
    expect(callCount).toBe(1); // should not call again
  });
});