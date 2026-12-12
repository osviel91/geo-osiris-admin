import { authorize } from "@/lib/auth";
import { revokeMcpCredential } from "@/lib/geo-api";
import { errorResponse, okResponse } from "@/lib/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const auth = authorize(request, { mutation: true });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  try {
    return okResponse(await revokeMcpCredential(id, auth.user.userId), 200, {
      "Cache-Control": "no-store",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
