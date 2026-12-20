import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  bulkUpdateFeatureStatusAction,
  deleteEmptyLayerAction,
  updateLayerAction,
} from "@/app/actions";
import { getCurrentUser } from "@/lib/auth";
import {
  bulkUpdateFeatureStatuses,
  deleteEmptyLayer,
  disableLayer,
  enableLayer,
  getLayer,
  updateLayer,
} from "@/lib/geo-api";
import type { AdminLayer } from "@/lib/types";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/geo-api", () => ({
  GeoApiError: class GeoApiError extends Error {
    status = 500;
  },
  archiveFeature: vi.fn(),
  bulkUpdateFeatureStatuses: vi.fn(),
  deleteEmptyLayer: vi.fn(),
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
});

describe("bulkUpdateFeatureStatusAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({
      userId: "reviewer",
      displayName: "Reviewer",
      email: null,
    });
    vi.mocked(bulkUpdateFeatureStatuses).mockResolvedValue({
      layer_id: "layer-1",
      target_status: "published",
      matched_count: 7,
      updated_count: 7,
      batch_id: "batch-1",
    });
  });

  it("submits the preview count and returns to the selected filter", async () => {
    const form = new FormData();
    form.set("layerId", "layer-1");
    form.set("targetStatus", "published");
    form.set("filterStatus", "draft");
    form.set("expectedCount", "7");

    const result = await bulkUpdateFeatureStatusAction(null, form);

    expect(result).toBeNull();
    expect(bulkUpdateFeatureStatuses).toHaveBeenCalledWith("layer-1", {
      target_status: "published",
      filter_status: "draft",
      expected_count: 7,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/layers/layer-1");
    expect(redirect).toHaveBeenCalledWith(
      "/layers/layer-1?status=draft&batchUpdated=7&batchTarget=published",
    );
  });

  it("rejects archived targets before calling the API", async () => {
    const form = new FormData();
    form.set("layerId", "layer-1");
    form.set("targetStatus", "archived");
    form.set("expectedCount", "1");

    const result = await bulkUpdateFeatureStatusAction(null, form);

    expect(result).toMatchObject({ error: { status: 422 } });
    expect(bulkUpdateFeatureStatuses).not.toHaveBeenCalled();
  });

  it("requires an authenticated Admin user", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const form = new FormData();
    form.set("layerId", "layer-1");
    form.set("targetStatus", "published");
    form.set("expectedCount", "1");

    const result = await bulkUpdateFeatureStatusAction(null, form);

    expect(result).toMatchObject({ error: { status: 401 } });
    expect(bulkUpdateFeatureStatuses).not.toHaveBeenCalled();
  });
});

describe("deleteEmptyLayerAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({
      userId: "reviewer",
      displayName: "Reviewer",
      email: null,
    });
    vi.mocked(deleteEmptyLayer).mockResolvedValue(undefined);
  });

  it("deletes through the API and returns to the layer list", async () => {
    const form = new FormData();
    form.set("layerId", "layer-1");
    form.set("confirmation", "phase4-smoke");

    const result = await deleteEmptyLayerAction(null, form);

    expect(result).toBeNull();
    expect(deleteEmptyLayer).toHaveBeenCalledWith("layer-1", "phase4-smoke");
    expect(revalidatePath).toHaveBeenCalledWith("/layers");
    expect(redirect).toHaveBeenCalledWith("/layers");
  });

  it("rejects a missing slug confirmation before calling the API", async () => {
    const form = new FormData();
    form.set("layerId", "layer-1");

    const result = await deleteEmptyLayerAction(null, form);

    expect(result).toMatchObject({ error: { status: 422 } });
    expect(deleteEmptyLayer).not.toHaveBeenCalled();
  });

  it("requires an authenticated Admin user", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const form = new FormData();
    form.set("layerId", "layer-1");
    form.set("confirmation", "phase4-smoke");

    const result = await deleteEmptyLayerAction(null, form);

    expect(result).toMatchObject({ error: { status: 401 } });
    expect(deleteEmptyLayer).not.toHaveBeenCalled();
  });
});
