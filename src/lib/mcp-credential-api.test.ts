import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMcpCredential, listMcpCredentials, revokeMcpCredential } from "@/lib/geo-api";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function lastCall(fetchMock: ReturnType<typeof vi.fn>): [string, RequestInit] {
  return fetchMock.mock.calls.at(-1) as [string, RequestInit];
}

describe("geo-api MCP credential client", () => {
  beforeEach(() => {
    process.env.GEO_API_URL = "http://geo.test";
    process.env.GEO_ADMIN_TOKEN = "geo-admin-token";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEO_API_URL;
    delete process.env.GEO_ADMIN_TOKEN;
    delete process.env.GEO_APPROVE_TOKEN;
  });

  it("lists credentials with the admin token and no approver header", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [], next_cursor: null }));
    vi.stubGlobal("fetch", fetchMock);

    await listMcpCredentials();

    const [url, init] = lastCall(fetchMock);
    expect(String(url)).toBe("http://geo.test/api/v1/admin/mcp-credentials");
    expect((init.headers as Headers).get("Authorization")).toBe("Bearer geo-admin-token");
    expect((init.headers as Headers).get("X-Approver-Identity")).toBeNull();
  });

  it("creates a credential with the admin token and approver identity", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: "c1", token: "tok" }, 201));
    vi.stubGlobal("fetch", fetchMock);

    await createMcpCredential({ name: "Import agent", mode: "staging" }, "user-1");

    const [url, init] = lastCall(fetchMock);
    expect(String(url)).toBe("http://geo.test/api/v1/admin/mcp-credentials");
    expect(init.method).toBe("POST");
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer geo-admin-token");
    expect(headers.get("X-Approver-Identity")).toBe("user-1");
    expect(JSON.parse(String(init.body))).toEqual({ name: "Import agent", mode: "staging" });
  });

  it("revokes a credential with the admin token and approver identity", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: "c1", revoked_at: "x" }));
    vi.stubGlobal("fetch", fetchMock);

    await revokeMcpCredential("c1", "user-1");

    const [url, init] = lastCall(fetchMock);
    expect(String(url)).toBe("http://geo.test/api/v1/admin/mcp-credentials/c1/revoke");
    expect(init.method).toBe("POST");
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer geo-admin-token");
    expect(headers.get("X-Approver-Identity")).toBe("user-1");
  });

  it("never uses the approve token for credential operations", async () => {
    process.env.GEO_APPROVE_TOKEN = "approve-token";
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [], next_cursor: null }));
    vi.stubGlobal("fetch", fetchMock);

    await listMcpCredentials();

    expect((lastCall(fetchMock)[1].headers as Headers).get("Authorization")).toBe(
      "Bearer geo-admin-token",
    );
  });
});
