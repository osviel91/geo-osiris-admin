import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { MockGeoApiError, createMcpCredentialMock, listMcpCredentialsMock } = vi.hoisted(() => {
  class MockGeoApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return {
    MockGeoApiError,
    createMcpCredentialMock: vi.fn(),
    listMcpCredentialsMock: vi.fn(),
  };
});

vi.mock("@/lib/geo-api", () => ({
  GeoApiError: MockGeoApiError,
  createMcpCredential: createMcpCredentialMock,
  listMcpCredentials: listMcpCredentialsMock,
}));

import { GET, POST } from "@/app/api/mcp-credentials/route";
import { enableProxyTrust, identityHeaders } from "@/test/identity";

function listRequest(headers: Record<string, string> = identityHeaders()): Request {
  return new Request("http://admin.test/api/mcp-credentials", { method: "GET", headers });
}

function createRequest(
  body: unknown,
  headers: Record<string, string> = identityHeaders(),
): Request {
  return new Request("http://admin.test/api/mcp-credentials", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function credential(overrides: Record<string, unknown> = {}) {
  return {
    id: "c1",
    client_id: "client-1",
    name: "Import agent",
    mode: "read",
    created_at: "2026-12-12T00:00:00Z",
    created_by: "user-1",
    revoked_at: null,
    revoked_by: null,
    ...overrides,
  };
}

describe("MCP credential BFF", () => {
  beforeEach(() => {
    enableProxyTrust();
  });

  afterEach(() => {
    listMcpCredentialsMock.mockReset();
    createMcpCredentialMock.mockReset();
    delete process.env.ADMIN_PROXY_SECRET;
  });

  describe("GET /api/mcp-credentials", () => {
    it("rejects unauthenticated list requests before calling the Geo API", async () => {
      const response = await GET(listRequest({}));

      expect(response.status).toBe(401);
      expect(listMcpCredentialsMock).not.toHaveBeenCalled();
    });

    it("returns metadata without secrets with a no-store response", async () => {
      listMcpCredentialsMock.mockResolvedValue({ items: [credential()], next_cursor: null });

      const response = await GET(listRequest());
      const payload = await response.json();

      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(payload).toEqual({ ok: true, data: { items: [credential()], next_cursor: null } });
      expect(JSON.stringify(payload)).not.toContain("token");
    });
  });

  describe("POST /api/mcp-credentials", () => {
    it("rejects unauthenticated creates before calling the Geo API", async () => {
      const response = await POST(createRequest({ name: "A", mode: "read" }, {}));

      expect(response.status).toBe(401);
      expect(createMcpCredentialMock).not.toHaveBeenCalled();
    });

    it("rejects cross-origin creates before calling the Geo API", async () => {
      const response = await POST(
        createRequest({ name: "A", mode: "read" }, { ...identityHeaders(), origin: "http://evil.test" }),
      );

      expect(response.status).toBe(403);
      expect(createMcpCredentialMock).not.toHaveBeenCalled();
    });

    it("rejects malformed JSON", async () => {
      const request = new Request("http://admin.test/api/mcp-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...identityHeaders() },
        body: "{not json",
      });

      const response = await POST(request);

      expect(response.status).toBe(400);
      expect(createMcpCredentialMock).not.toHaveBeenCalled();
    });

    it("rejects a missing or empty name", async () => {
      const response = await POST(createRequest({ name: "   ", mode: "read" }));

      expect(response.status).toBe(422);
      expect(createMcpCredentialMock).not.toHaveBeenCalled();
    });

    it("rejects a name beyond the bounded length", async () => {
      const response = await POST(createRequest({ name: "a".repeat(101), mode: "read" }));

      expect(response.status).toBe(422);
      expect(createMcpCredentialMock).not.toHaveBeenCalled();
    });

    it("rejects an invalid mode", async () => {
      const response = await POST(createRequest({ name: "A", mode: "admin" }));

      expect(response.status).toBe(422);
      expect(createMcpCredentialMock).not.toHaveBeenCalled();
    });

    it("creates a scoped credential and returns it once with no-store", async () => {
      createMcpCredentialMock.mockResolvedValue({ ...credential(), token: "secret-token-value" });

      const response = await POST(createRequest({ name: "Import agent", mode: "read" }));
      const payload = await response.json();

      expect(response.status).toBe(201);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(payload).toMatchObject({ ok: true });
      expect(payload.data.token).toBe("secret-token-value");
      expect(createMcpCredentialMock).toHaveBeenCalledWith(
        { name: "Import agent", mode: "read" },
        "user-1",
      );
    });

    it("derives the approver identity from the session, ignoring body-supplied identity", async () => {
      createMcpCredentialMock.mockResolvedValue({ ...credential(), token: "tok" });

      const response = await POST(
        createRequest({ name: "Agent", mode: "staging", created_by: "attacker", approver: "attacker" }),
      );

      expect(response.status).toBe(201);
      expect(createMcpCredentialMock).toHaveBeenCalledWith(
        { name: "Agent", mode: "staging" },
        "user-1",
      );
    });

    it("preserves backend errors", async () => {
      createMcpCredentialMock.mockRejectedValue(new MockGeoApiError(403, "Forbidden"));

      const response = await POST(createRequest({ name: "Agent", mode: "read" }));
      const payload = await response.json();

      expect(response.status).toBe(403);
      expect(payload).toMatchObject({ ok: false, error: { status: 403 } });
    });
  });
});
