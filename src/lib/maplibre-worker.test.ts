import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("MapLibre worker assets", () => {
  it("publishes the worker and its relative shared module at matching public paths", async () => {
    const worker = await readFile("public/maplibre-gl/maplibre-gl-worker.mjs", "utf8");
    const shared = await readFile("public/maplibre-gl/maplibre-gl-shared.mjs", "utf8");

    expect(worker).toContain('"./maplibre-gl-shared.mjs"');
    expect(shared.length).toBeGreaterThan(0);
  });
});
