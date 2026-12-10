import { NextResponse } from "next/server";

import { authorize } from "@/lib/auth";
import { rewriteCartoStyle } from "@/lib/carto-map";

const STYLE_URL = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

export const revalidate = 3600;

export async function GET(request: Request): Promise<Response> {
  const authorization = authorize(request);
  if ("response" in authorization) return authorization.response;

  try {
    const response = await fetch(STYLE_URL, {
      cache: "force-cache",
      next: { revalidate },
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Map style unavailable" }, { status: 502 });
    }

    const style = rewriteCartoStyle(await response.json());
    return NextResponse.json(style, {
      headers: { "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return NextResponse.json({ error: "Map style unavailable" }, { status: 502 });
  }
}
