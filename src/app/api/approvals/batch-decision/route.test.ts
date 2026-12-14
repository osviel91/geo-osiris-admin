import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { MockGeoApiError, decideApprovalBatchMock } = vi.hoisted(() => {
  class MockGeoApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return { MockGeoApiError, decideApprovalBatchMock: vi.fn() };
});

vi.mock("@/lib/geo-api", () => ({
  GeoApiError: MockGeoApiError,
  decideApprovalBatch: decideApprovalBatchMock,
}));

import { POST } from "@/app/api/approvals/batch-decision/route";
import { enableProxyTrust, identityHeaders } from "@/test/identity";

function batchDecisionRequest(
  body: unknown,
  headers: Record<string, string> = identityHeaders(),
): Request {
  return new Request("http://admin.test/api/approvals/batch-decision", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/approvals/batch-decision", () => {
  beforeEach(() => {
    enableProxyTrust();
  });

  afterEach(() => {
    decideApprovalBatchMock.mockReset();
    delete process.env.ADMIN_PROXY_SECRET;
  });

  it("rejects unauthenticated batch decisions before calling the Geo API", async () => {
    const response = await POST(
      batchDecisionRequest({ batch_id: "batch-1", decision: "approve" }, {}),
    );

    expect(response.status).toBe(401);
    expect(decideApprovalBatchMock).not.toHaveBeenCalled();
  });

  it("rejects cross-origin batch decisions before calling the Geo API", async () => {
    const response = await POST(
      batchDecisionRequest(
        { batch_id: "batch-1", decision: "approve" },
        { ...identityHeaders(), origin: "https://evil.test" },
      ),
    );

    expect(response.status).toBe(403);
    expect(decideApprovalBatchMock).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON bodies", async () => {
    const request = new Request("http://admin.test/api/approvals/batch-decision", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...identityHeaders() },
      body: "{",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(decideApprovalBatchMock).not.toHaveBeenCalled();
  });

  it("rejects bodies missing a valid batch id or decision", async () => {
    const missingId = await POST(batchDecisionRequest({ decision: "approve" }));
    const invalidDecision = await POST(
      batchDecisionRequest({ batch_id: "batch-1", decision: "maybe" }),
    );

    expect(missingId.status).toBe(422);
    expect(invalidDecision.status).toBe(422);
    expect(decideApprovalBatchMock).not.toHaveBeenCalled();
  });

  it("forwards approve using the session userId and ignores body identity", async () => {
    decideApprovalBatchMock.mockResolvedValue({ id: "batch-1", state: "approved" });

    const response = await POST(
      batchDecisionRequest({
        batch_id: "batch-1",
        decision: "approve",
        approved_by: "attacker",
        user_id: "attacker",
        username: "attacker",
      }),
    );

    expect(response.status).toBe(200);
    expect(decideApprovalBatchMock).toHaveBeenCalledWith(
      "batch-1",
      "approve",
      undefined,
      "user-1",
    );
  });

  it("forwards reject with the session userId and truncates reason to 1000 characters", async () => {
    decideApprovalBatchMock.mockResolvedValue({ id: "batch-1", state: "rejected" });
    const longReason = "x".repeat(1_500);

    const response = await POST(
      batchDecisionRequest({
        batch_id: "batch-1",
        decision: "reject",
        reason: longReason,
        approved_by: "attacker",
        username: "attacker",
      }),
    );

    expect(response.status).toBe(200);
    expect(decideApprovalBatchMock).toHaveBeenCalledWith(
      "batch-1",
      "reject",
      "x".repeat(1_000),
      "user-1",
    );
  });

  it("preserves backend 409 state conflicts", async () => {
    decideApprovalBatchMock.mockRejectedValue(
      new MockGeoApiError(409, "Batch changed after this request."),
    );

    const response = await POST(
      batchDecisionRequest({ batch_id: "batch-1", decision: "approve" }),
    );
    const payload = await response.json();

    expect(response.status).toBe(409);
    expect(payload).toMatchObject({ ok: false, error: { status: 409 } });
  });
});
