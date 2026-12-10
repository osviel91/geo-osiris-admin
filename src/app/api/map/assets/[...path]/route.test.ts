import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { identityHeaders, PROXY_SECRET } from "@/test/identity";
import { GET } from "./route";

const originalFetch = globalThis.fetch;
const originalSecret = process.env.ADMIN_PROXY_SECRET;
const authorizedRequest = (url: string) =>
  new Request(url, { headers: identityHeaders() });

describe("GET /api/map/assets/[...path]", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    process.env.ADMIN_PROXY_SECRET = PROXY_SECRET;
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.stubGlobal("fetch", originalFetch);
    if (originalSecret === undefined) delete process.env.ADMIN_PROXY_SECRET;
    else process.env.ADMIN_PROXY_SECRET = originalSecret;
  });

  it("rejects requests without trusted proxy identity before fetching CARTO", async () => {
    const response = await GET(
      new Request("http://admin.test/api/map/assets/v/release/fonts/Open%20Sans%20Regular/0-255.pbf"),
      { params: Promise.resolve({ path: ["v", "release", "fonts", "Open Sans Regular", "0-255.pbf"] }) },
    );

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("proxies an allowlisted CARTO asset without forwarding client headers", async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array([0, 1, 2]), {
        headers: { "content-type": "application/x-protobuf" },
      }),
    );
    const request = authorizedRequest("http://admin.test/api/map/assets/v/release/fonts/Open%20Sans%20Regular/0-255.pbf");

    const response = await GET(request, {
      params: Promise.resolve({
        path: ["v", "release", "fonts", "Open Sans Regular", "0-255.pbf"],
      }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/x-protobuf");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual([0, 1, 2]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://tiles.basemaps.cartocdn.com/v/release/fonts/Open%20Sans%20Regular/0-255.pbf",
      expect.objectContaining({ redirect: "error", cache: "force-cache" }),
    );
  });

  it("rejects unsupported paths before making an upstream request", async () => {
    const response = await GET(authorizedRequest("http://admin.test/api/map/assets/anything"), {
      params: Promise.resolve({ path: ["v", "release", "private", "data", "secret"] }),
    });

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not follow upstream redirects", async () => {
    fetchMock.mockRejectedValue(new Error("redirect blocked"));
    const response = await GET(authorizedRequest("http://admin.test/api/map/assets/test"), {
      params: Promise.resolve({
        path: ["v", "release", "fonts", "Open Sans Regular", "0-255.pbf"],
      }),
    });

    expect(response.status).toBe(502);
  });
});
