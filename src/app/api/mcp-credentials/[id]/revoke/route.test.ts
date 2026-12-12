import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { MockGeoApiError, revokeMcpCredentialMock } = vi.hoisted(() => {
  class MockGeoApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return { MockGeoApiError, revokeMcpCredentialMock: vi.fn() };
});

vi.mock("@/lib/geo-api", () => ({
  GeoApiError: MockGeoApiError,
  revokeMcpCredential: revokeMcpCredentialMock,
}));

import { POST } from "@/app/api/mcp-credentials/[id]/revoke/route";
import { enableProxyTrust, identityHeaders } from "@/test/identity";

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

function revokeRequest(headers: Record<string, string> = identityHeaders()): Request {
  return new Request("http://admin.test/api/mcp-credentials/c1/revoke", {
    method: "POST",
    headers,
  });
}

const revoked = {
  id: "c1",
  client_id: "client-1",
  name: "Import agent",
  mode: "read",
  created_at: "2026-12-12T00:00:00Z",
  created_by: "user-1",
  revoked_at: "2026-12-12T01:00:00Z",
  revoked_by: "user-1",
};

describe("POST /api/mcp-credentials/[id]/revoke", () => {
  beforeEach(() => {
    enableProxyTrust();
  });

  afterEach(() => {
    revokeMcpCredentialMock.mockReset();
    delete process.env.ADMIN_PROXY_SECRET;
  });

  it("rejects unauthenticated revokes before calling the Geo API", async () => {
    const response = await POST(revokeRequest({}), context("c1"));

    expect(response.status).toBe(401);
    expect(revokeMcpCredentialMock).not.toHaveBeenCalled();
  });

  it("rejects cross-origin revokes before calling the Geo API", async () => {
    const response = await POST(
      revokeRequest({ ...identityHeaders(), origin: "http://evil.test" }),
      context("c1"),
    );

    expect(response.status).toBe(403);
    expect(revokeMcpCredentialMock).not.toHaveBeenCalled();
  });

  it("revokes a credential with the session actor and a no-store response", async () => {
    revokeMcpCredentialMock.mockResolvedValue(revoked);

    const response = await POST(revokeRequest(), context("c1"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(payload).toMatchObject({ ok: true, data: { id: "c1", revoked_by: "user-1" } });
    expect(JSON.stringify(payload)).not.toContain("token");
    expect(revokeMcpCredentialMock).toHaveBeenCalledWith("c1", "user-1");
  });

  it("preserves backend errors", async () => {
    revokeMcpCredentialMock.mockRejectedValue(new MockGeoApiError(404, "Not found"));

    const response = await POST(revokeRequest(), context("c1"));
    const payload = await response.json();

    expect(response.status).toBe(404);
    expect(payload).toMatchObject({ ok: false, error: { status: 404 } });
  });
});
