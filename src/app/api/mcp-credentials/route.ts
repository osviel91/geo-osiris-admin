import { authorize } from "@/lib/auth";
import { createMcpCredential, listMcpCredentials } from "@/lib/geo-api";
import { errorResponse, failResponse, okResponse } from "@/lib/http";

const MAX_NAME_LENGTH = 100;

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request): Promise<Response> {
  const auth = authorize(request);
  if ("response" in auth) return auth.response;

  try {
    return okResponse(await listMcpCredentials(), 200, NO_STORE);
  } catch (error) {
    return errorResponse(error);
  }
}

type CreateBody = { name?: unknown; mode?: unknown };

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, { mutation: true });
  if ("response" in auth) return auth.response;

  let body: CreateBody;
  try {
    body = (await request.json()) as CreateBody;
  } catch {
    return failResponse(400, "Invalid request body");
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return failResponse(422, "A non-empty name is required");
  }
  if (name.length > MAX_NAME_LENGTH) {
    return failResponse(422, `name must be ${MAX_NAME_LENGTH} characters or fewer`);
  }
  const mode = body.mode;
  if (mode !== "read" && mode !== "staging") {
    return failResponse(422, 'mode must be "read" or "staging"');
  }

  try {
    const credential = await createMcpCredential({ name, mode }, auth.user.userId);
    return okResponse(credential, 201, NO_STORE);
  } catch (error) {
    return errorResponse(error);
  }
}
