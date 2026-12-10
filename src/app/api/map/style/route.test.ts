import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { identityHeaders, PROXY_SECRET } from "@/test/identity";
import { GET } from "./route";

const originalFetch = globalThis.fetch;
const originalSecret = process.env.ADMIN_PROXY_SECRET;
const originalPublicOrigin = process.env.ADMIN_PUBLIC_ORIGIN;
const publicOrigin = "https://geo-admin.test";
const authorizedRequest = () =>
  new Request("http://admin.test/api/map/style", { headers: identityHeaders() });

const cartoStyle = {
  version: 8,
  glyphs: "https://tiles.basemaps.cartocdn.com/v/release/fonts/{fontstack}/{range}.pbf",
  sprite: "https://tiles.basemaps.cartocdn.com/v/release/gl/positron-gl-style/sprite",
  sources: {
    streets: {
      type: "vector",
      tiles: ["https://tiles.basemaps.cartocdn.com/v/release/vectortiles/carto.streets/v2/{z}/{x}/{y}.mvt"],
    },
  },
};

describe("GET /api/map/style", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    process.env.ADMIN_PROXY_SECRET = PROXY_SECRET;
    process.env.ADMIN_PUBLIC_ORIGIN = publicOrigin;
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.stubGlobal("fetch", originalFetch);
    if (originalSecret === undefined) delete process.env.ADMIN_PROXY_SECRET;
    else process.env.ADMIN_PROXY_SECRET = originalSecret;
    if (originalPublicOrigin === undefined) delete process.env.ADMIN_PUBLIC_ORIGIN;
    else process.env.ADMIN_PUBLIC_ORIGIN = originalPublicOrigin;
  });

  it("rejects requests without trusted proxy identity before fetching CARTO", async () => {
    const response = await GET(new Request("http://admin.test/api/map/style"));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the request origin in local development when no public origin is configured", async () => {
    delete process.env.ADMIN_PUBLIC_ORIGIN;
    fetchMock.mockResolvedValue(Response.json(cartoStyle));

    const response = await GET(authorizedRequest());

    expect(response.status).toBe(200);
    expect((await response.json()).sprite).toBe(
      "http://admin.test/api/map/assets/v/release/gl/positron-gl-style/sprite",
    );
  });

  it("rejects an invalid configured public origin", async () => {
    process.env.ADMIN_PUBLIC_ORIGIN = "https://geo-admin.test/subpath";
    fetchMock.mockResolvedValue(Response.json(cartoStyle));

    const response = await GET(authorizedRequest());

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Map style unavailable" });
  });

  it("fetches the fixed CARTO style and rewrites its resources to same-origin URLs", async () => {
    fetchMock.mockResolvedValue(Response.json(cartoStyle));

    const response = await GET(authorizedRequest());

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(await response.json()).toMatchObject({
      glyphs: `${publicOrigin}/api/map/assets/v/release/fonts/{fontstack}/{range}.pbf`,
      sprite: `${publicOrigin}/api/map/assets/v/release/gl/positron-gl-style/sprite`,
      sources: {
        streets: {
          tiles: [
            `${publicOrigin}/api/map/assets/v/release/vectortiles/carto.streets/v2/{z}/{x}/{y}.mvt`,
          ],
        },
      },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
      expect.objectContaining({ cache: "force-cache" }),
    );
  });

  it("fails closed if the upstream style references a resource outside the fixed host", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ ...cartoStyle, glyphs: "https://evil.example/fonts/{fontstack}/{range}.pbf" }),
    );

    const response = await GET(authorizedRequest());

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Map style unavailable" });
  });

  it("returns 502 when CARTO cannot provide the style", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    const response = await GET(authorizedRequest());

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Map style unavailable" });
  });
});
