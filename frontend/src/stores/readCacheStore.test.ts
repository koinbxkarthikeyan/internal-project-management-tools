import { beforeEach, describe, expect, it } from "vitest";
import { cachedRead, clearReads, isCacheable, keepRead, useReadCache } from "./readCacheStore";

describe("read cache", () => {
  beforeEach(() => clearReads());

  it("keeps only the page reads and returns them until cleared", () => {
    expect(isCacheable("/items/qa")).toBe(true);
    expect(isCacheable("/items/12")).toBe(true);
    expect(isCacheable("/items/12/tickets")).toBe(true);
    expect(isCacheable("/items")).toBe(false);
    expect(isCacheable("/messages")).toBe(false);
    keepRead("/items/12", { id: 12 }, useReadCache.getState().generation);
    expect(cachedRead("/items/12")).toEqual({ data: { id: 12 } });
    clearReads();
    expect(cachedRead("/items/12")).toBeUndefined();
  });

  it("drops an answer that was on its way when something changed", () => {
    const before = useReadCache.getState().generation;
    clearReads();
    keepRead("/items/qa", [], before);
    expect(cachedRead("/items/qa")).toBeUndefined();
  });
});
