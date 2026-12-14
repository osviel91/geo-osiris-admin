import { authorize } from "@/lib/auth";
import { decideApprovalBatch } from "@/lib/geo-api";
import { errorResponse, failResponse, okResponse } from "@/lib/http";

type DecisionBody = {
  batch_id?: unknown;
  decision?: unknown;
  reason?: unknown;
};

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, { mutation: true });
  if ("response" in auth) return auth.response;

  let body: DecisionBody;
  try {
    body = (await request.json()) as DecisionBody;
  } catch {
    return failResponse(400, "Invalid request body");
  }

  const batchId = typeof body.batch_id === "string" ? body.batch_id : "";
  const decision = body.decision;
  const reason = typeof body.reason === "string" ? body.reason.slice(0, 1_000) : undefined;
  if (!batchId || (decision !== "approve" && decision !== "reject")) {
    return failResponse(422, "batch_id and decision are required");
  }

  try {
    const batch = await decideApprovalBatch(batchId, decision, reason, auth.user.userId);
    return okResponse(batch);
  } catch (error) {
    return errorResponse(error);
  }
}