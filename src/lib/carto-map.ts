const CARTO_ASSET_HOST = "tiles.basemaps.cartocdn.com";
const ASSET_PREFIX = "/api/map/assets";

export type CartoStyle = {
  glyphs?: string;
  sprite?: string;
  sources?: Record<string, { url?: string; tiles?: string[]; [key: string]: unknown }>;
  [key: string]: unknown;
};

function rewriteAssetUrl(value: string, assetOrigin: string): string {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.hostname !== CARTO_ASSET_HOST ||
    url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("Unexpected CARTO asset URL");
  }
  return `${new URL(assetOrigin).origin}${ASSET_PREFIX}${value.slice(url.origin.length)}`;
}

export function rewriteCartoStyle(style: unknown, assetOrigin: string): CartoStyle {
  const originUrl = new URL(assetOrigin);
  if (
    originUrl.origin !== assetOrigin ||
    originUrl.pathname !== "/" ||
    originUrl.search ||
    originUrl.hash
  ) {
    throw new Error("Invalid Geo Admin asset origin");
  }
  if (!style || typeof style !== "object" || Array.isArray(style)) {
    throw new Error("Invalid CARTO style document");
  }

  const rewritten = structuredClone(style) as CartoStyle;
  if (typeof rewritten.glyphs === "string") {
    rewritten.glyphs = rewriteAssetUrl(rewritten.glyphs, assetOrigin);
  }
  if (typeof rewritten.sprite === "string") {
    rewritten.sprite = rewriteAssetUrl(rewritten.sprite, assetOrigin);
  }

  for (const source of Object.values(rewritten.sources ?? {})) {
    if (typeof source.url === "string") {
      throw new Error("CARTO style must provide tile templates directly");
    }
    if (Array.isArray(source.tiles)) {
      source.tiles = source.tiles.map((tile) => rewriteAssetUrl(tile, assetOrigin));
    }
  }

  return rewritten;
}

export function isAllowedCartoAssetPath(path: string[]): boolean {
  if (
    path.length < 5 ||
    path[0] !== "v" ||
    !/^[A-Za-z0-9.-]+$/.test(path[1]) ||
    path.some((segment) => segment === "." || segment === ".." || segment === "")
  ) {
    return false;
  }

  const kind = path[2];
  if (kind === "fonts") {
    return (
      path.length === 5 &&
      /^[A-Za-z0-9 ,_.-]+$/.test(path[3]) &&
      /^\d+-\d+\.pbf$/.test(path[4])
    );
  }

  if (kind === "gl") {
    return (
      path.length === 5 &&
      path[3] === "positron-gl-style" &&
      /^sprite(?:@2x)?\.(?:json|png)$/.test(path[4])
    );
  }

  if (kind === "vectortiles") {
    return (
      path.length === 8 &&
      path[3] === "carto.streets" &&
      path[4] === "v2" &&
      /^\d+$/.test(path[5]) &&
      /^\d+$/.test(path[6]) &&
      /^\d+\.mvt$/.test(path[7])
    );
  }

  return false;
}

export function cartoAssetUrl(path: string[]): string {
  if (!isAllowedCartoAssetPath(path)) throw new Error("Invalid CARTO asset path");
  return `https://${CARTO_ASSET_HOST}/${path.map(encodeURIComponent).join("/")}`;
}
