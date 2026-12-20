import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  bulkUpdateFeatureStatuses,
  deleteEmptyLayer,
  disableLayer,
  enableLayer,
  GeoApiError,
  getFeatureStatusCounts,
  geoFetch,
  listFeatures,
  listLayers,
} from "@/lib/geo-api";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("geo-api server client", () => {
  beforeEach(() => {
    process.env.GEO_API_URL = "http://geo.test";
    process.env.GEO_ADMIN_TOKEN = "secret-token";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEO_API_URL;
    delete process.env.GEO_ADMIN_TOKEN;
  });

  it("sends the admin token as a server-side Authorization header", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ items: [], next_cursor: null }));
    vi.stubGlobal("fetch", fetchMock);

    await listLayers();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(url)).toBe("http://geo.test/api/v1/admin/layers?limit=100");
    expect((init.headers as Headers).get("Authorization")).toBe("Bearer secret-token");
  });

  it("passes opaque cursors through without decoding or rebuilding them", async () => {
    const cursor = "eyJyb3dfbnVtYmVyIjogNX0=+/";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ items: [], next_cursor: "next==" }));
    vi.stubGlobal("fetch", fetchMock);

    const page = await listFeatures("layer-1", { cursor, status: "published" });

    const url = new URL(String((fetchMock.mock.calls[0] as [string])[0]));
    expect(url.searchParams.get("cursor")).toBe(cursor);
    expect(url.searchParams.get("status")).toBe("published");
    expect(page.next_cursor).toBe("next==");
  });

  it("routes layer state changes through the audited lifecycle endpoints", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ id: "layer-1" }))
      .mockResolvedValueOnce(jsonResponse({ id: "layer-1" }));
    vi.stubGlobal("fetch", fetchMock);

    await enableLayer("layer-1");
    await disableLayer("layer-1");

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://geo.test/api/v1/admin/layers/layer-1/enable",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://geo.test/api/v1/admin/layers/layer-1/disable",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("sends the layer slug with the empty-layer delete request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(null));
    vi.stubGlobal("fetch", fetchMock);

    await deleteEmptyLayer("layer-1", "phase4-smoke");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://geo.test/api/v1/admin/layers/layer-1",
      expect.objectContaining({
        method: "DELETE",
        body: JSON.stringify({ confirmation: "phase4-smoke" }),
      }),
    );
  });

  it("loads exact feature status counts for the selected layer filter", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ draft: 7, published: 2, stale: 1 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const counts = await getFeatureStatusCounts("layer-1", "draft");

    expect(counts).toEqual({ draft: 7, published: 2, stale: 1 });
    expect(String((fetchMock.mock.calls[0] as [string])[0])).toBe(
      "http://geo.test/api/v1/admin/layers/layer-1/features/status-counts?status=draft",
    );
  });

  it("submits one preview-checked batch feature status mutation", async () => {
    const body = {
      target_status: "published" as const,
      filter_status: "draft" as const,
      expected_count: 7,
    };
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        layer_id: "layer-1",
        target_status: "published",
        matched_count: 7,
        updated_count: 7,
        batch_id: "batch-1",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await bulkUpdateFeatureStatuses("layer-1", body);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://geo.test/api/v1/admin/layers/layer-1/features/bulk-status",
      expect.objectContaining({ method: "POST", body: JSON.stringify(body) }),
    );
  });

  it("surfaces 401 as a GeoApiError with status 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ detail: "Invalid token" }, 401)),
    );
    await expect(listLayers()).rejects.toMatchObject({ status: 401 });
  });

  it("formats 422 validation arrays into a readable message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { detail: [{ loc: ["body", "slug"], msg: "String should match pattern" }] },
          422,
        ),
      ),
    );
    const error = await listLayers().catch((issue: unknown) => issue);
    expect(error).toBeInstanceOf(GeoApiError);
    expect((error as GeoApiError).status).toBe(422);
    expect((error as GeoApiError).message).toContain("body.slug");
    expect((error as GeoApiError).message).toContain("String should match pattern");
  });

  it("maps network failures to 503", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
    await expect(geoFetch("/api/v1/admin/layers")).rejects.toMatchObject({
      status: 503,
    });
  });

  it("fails closed when server configuration is missing", async () => {
    delete process.env.GEO_ADMIN_TOKEN;
    await expect(listLayers()).rejects.toMatchObject({ status: 500 });
  });
});
