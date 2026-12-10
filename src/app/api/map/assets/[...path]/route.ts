import { authorize } from "@/lib/auth";
import { cartoAssetUrl, isAllowedCartoAssetPath } from "@/lib/carto-map";

export const revalidate = 86400;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const authorization = authorize(request);
  if ("response" in authorization) return authorization.response;

  const { path } = await params;
  if (!isAllowedCartoAssetPath(path)) return new Response(null, { status: 404 });

  try {
    const upstream = await fetch(cartoAssetUrl(path), {
      cache: "force-cache",
      next: { revalidate },
      redirect: "error",
    });
    if (!upstream.ok) return new Response(null, { status: upstream.status });

    const headers = new Headers({
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    const contentType = upstream.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);

    return new Response(upstream.body, { status: 200, headers });
  } catch {
    return new Response(null, { status: 502 });
  }
}
