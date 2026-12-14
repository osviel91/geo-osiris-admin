import { beforeEach, describe, expect, it, vi } from "vitest";

import { updateLayerAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import { disableLayer, enableLayer, getLayer, updateLayer } from "@/lib/geo-api";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AdminLayer } from "@/lib/types";

vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/geo-api", () => ({
  GeoApiError: class GeoApiError extends Error {
    status = 500;
  },
  archiveFeature: vi.fn(),
  createFeature: vi.fn(),
  createLayer: vi.fn(),
  disableLayer: vi.fn(),
  enableLayer: vi.fn(),
  getLayer: vi.fn(),
  updateFeature: vi.fn(),
  updateLayer: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

function layerForm(enabled: boolean): FormData {
  const form = new FormData();
  form.set("layerId", "layer-1");
  form.set("name", "Layer");
  form.set("category", "AMATEUR_RADIO");
  if (enabled) form.set("enabled", "on");
  return form;
}

describe("updateLayerAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({
      userId: "reviewer",
      displayName: "Reviewer",
      email: null,
    });
    vi.mocked(updateLayer).mockResolvedValue({} as AdminLayer);
    vi.mocked(enableLayer).mockResolvedValue(undefined);
    vi.mocked(disableLayer).mockResolvedValue(undefined);
  });

  it("routes an enabled checkbox change through the audited lifecycle endpoint", async () => {
    vi.mocked(getLayer).mockResolvedValue({ enabled: false } as AdminLayer);

    await updateLayerAction(null, layerForm(true));

    expect(updateLayer).toHaveBeenCalledOnce();
    expect(vi.mocked(updateLayer).mock.calls[0][1]).not.toHaveProperty("enabled");
    expect(enableLayer).toHaveBeenCalledWith("layer-1");
    expect(disableLayer).not.toHaveBeenCalled();
    expect(vi.mocked(updateLayer).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(enableLayer).mock.invocationCallOrder[0],
    );
  });

  it("uses the lifecycle endpoint to disable a layer when unchecked", async () => {
    vi.mocked(getLayer).mockResolvedValue({ enabled: true } as AdminLayer);

    await updateLayerAction(null, layerForm(false));

    expect(disableLayer).toHaveBeenCalledWith("layer-1");
    expect(enableLayer).not.toHaveBeenCalled();
  });

  it("does not create a lifecycle event when enabled state is unchanged", async () => {
    vi.mocked(getLayer).mockResolvedValue({ enabled: false } as AdminLayer);

    await updateLayerAction(null, layerForm(false));

    expect(enableLayer).not.toHaveBeenCalled();
    expect(disableLayer).not.toHaveBeenCalled();
  });

  it("returns an error and does not revalidate or redirect when the lifecycle update fails", async () => {
    vi.mocked(getLayer).mockResolvedValue({ enabled: false } as AdminLayer);
    vi.mocked(enableLayer).mockRejectedValue(new Error("lifecycle unavailable"));

    const result = await updateLayerAction(null, layerForm(true));

    expect(updateLayer).toHaveBeenCalledOnce();
    expect(enableLayer).toHaveBeenCalledWith("layer-1");
    expect(result?.error).toMatchObject({ message: "lifecycle unavailable" });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
