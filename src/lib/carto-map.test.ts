import { describe, expect, it } from "vitest";

import { cartoAssetUrl, isAllowedCartoAssetPath, rewriteCartoStyle } from "@/lib/carto-map";

const path = ["v", "20261118-01", "fonts", "Open Sans Regular", "0-255.pbf"];
const ASSET_ORIGIN = "https://geo-admin.example.test";

describe("CARTO style proxy", () => {
  it("rewrites glyph, sprite, and vector tile templates to same-origin paths", () => {
    const style = rewriteCartoStyle({
      glyphs: "https://tiles.basemaps.cartocdn.com/v/release/fonts/{fontstack}/{range}.pbf",
      sprite: "https://tiles.basemaps.cartocdn.com/v/release/gl/positron-gl-style/sprite",
      sources: {
        streets: {
          tiles: ["https://tiles.basemaps.cartocdn.com/v/release/{z}/{x}/{y}.mvt"],
        },
      },
    }, ASSET_ORIGIN);

    expect(style.glyphs).toBe(
      "https://geo-admin.example.test/api/map/assets/v/release/fonts/{fontstack}/{range}.pbf",
    );
    expect(style.sprite).toBe(
      "https://geo-admin.example.test/api/map/assets/v/release/gl/positron-gl-style/sprite",
    );
    expect(style.sources?.streets.tiles).toEqual([
      "https://geo-admin.example.test/api/map/assets/v/release/{z}/{x}/{y}.mvt",
    ]);
  });

  it("rejects style assets hosted outside the fixed CARTO tile host", () => {
    expect(() =>
      rewriteCartoStyle({ sprite: "https://evil.example/sprite" }, ASSET_ORIGIN),
    ).toThrow("Unexpected CARTO asset URL");
  });

  it("rejects unexpected ports and query parameters", () => {
    expect(() =>
      rewriteCartoStyle({ sprite: "https://tiles.basemaps.cartocdn.com:8443/sprite" }, ASSET_ORIGIN),
    ).toThrow("Unexpected CARTO asset URL");
    expect(() =>
      rewriteCartoStyle({ sprite: "https://tiles.basemaps.cartocdn.com/sprite?redirect=1" }, ASSET_ORIGIN),
    ).toThrow("Unexpected CARTO asset URL");
  });

  it("fails closed on TileJSON sources instead of leaving external resource URLs", () => {
    expect(() =>
      rewriteCartoStyle({
        sources: { streets: { url: "https://tiles.basemaps.cartocdn.com/v/release/tiles.json" } },
      }, ASSET_ORIGIN),
    ).toThrow("CARTO style must provide tile templates directly");
  });

  it("allows only known CARTO asset path shapes", () => {
    expect(isAllowedCartoAssetPath(path)).toBe(true);
    expect(
      isAllowedCartoAssetPath([
        "v",
        "20261118-01",
        "fonts",
        "Montserrat Medium,Open Sans Regular,Noto Sans Regular",
        "0-255.pbf",
      ]),
    ).toBe(true);
    expect(
      isAllowedCartoAssetPath([
        "v",
        "20261118-01",
        "vectortiles",
        "carto.streets",
        "v2",
        "2",
        "2",
        "1.mvt",
      ]),
    ).toBe(true);
    expect(isAllowedCartoAssetPath(["v", "1", "../../etc", "passwd", "x"])).toBe(false);
    expect(isAllowedCartoAssetPath(["v", "1", "fonts", "Open Sans", "bad.txt"])).toBe(false);
  });

  it("encodes path segments when building the fixed-host upstream URL", () => {
    expect(cartoAssetUrl(path)).toBe(
      "https://tiles.basemaps.cartocdn.com/v/20261118-01/fonts/Open%20Sans%20Regular/0-255.pbf",
    );
  });
});
