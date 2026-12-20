"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth";
import {
  archiveFeature,
  bulkUpdateFeatureStatuses,
  createFeature,
  createLayer,
  deleteEmptyLayer,
  disableLayer,
  enableLayer,
  getLayer,
  updateFeature,
  updateLayer,
} from "@/lib/geo-api";
import { describeError, type ActionState } from "@/lib/errors";
import { buildFeatureWrite, type FeatureFormFields } from "@/lib/feature-form";
import {
  buildLayerCreate,
  buildLayerUpdate,
  type LayerFormFields,
} from "@/lib/layer-form";
import {
  isBatchFeatureStatus,
  type BatchFeatureStatus,
  type FeatureStatus,
} from "@/lib/types";

function unauthorized(): ActionState {
  return { error: { status: 401, message: "Authentication required." } };
}

function str(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function layerFields(formData: FormData): LayerFormFields {
  return {
    name: str(formData, "name"),
    slug: str(formData, "slug"),
    description: str(formData, "description"),
    category: str(formData, "category"),
    enabled: formData.get("enabled") === "on" || formData.get("enabled") === "true",
    styleLabelProperty: str(formData, "styleLabelProperty"),
    styleMarker: str(formData, "styleMarker"),
    stylePopupProperties: str(formData, "stylePopupProperties"),
    duplicateIdentityProperties: str(formData, "duplicateIdentityProperties"),
    duplicateCoordinateRadiusM: str(formData, "duplicateCoordinateRadiusM"),
  };
}

function featureFields(formData: FormData): FeatureFormFields {
  return {
    latitude: str(formData, "latitude"),
    longitude: str(formData, "longitude"),
    status: (str(formData, "status") || "draft") as FeatureStatus,
    externalId: str(formData, "externalId"),
    sourceName: str(formData, "sourceName"),
    sourceUrl: str(formData, "sourceUrl"),
    sourceRecordId: str(formData, "sourceRecordId"),
    propertiesJson: str(formData, "propertiesJson"),
  };
}

export async function createLayerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await getCurrentUser())) return unauthorized();
  const fields = layerFields(formData);
  if (!fields.name.trim() || !fields.slug?.trim() || !fields.category.trim()) {
    return { error: { status: 422, message: "Name, slug and category are required." } };
  }
  let created: { id: string; slug: string };
  try {
    created = await createLayer(buildLayerCreate(fields));
  } catch (error) {
    return { error: describeError(error) };
  }
  revalidatePath("/layers");
  redirect(`/layers/${created.id}`);
}

export async function updateLayerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await getCurrentUser())) return unauthorized();
  const layerId = str(formData, "layerId");
  const fields = layerFields(formData);
  if (!layerId) return { error: { status: 422, message: "Missing layer id." } };
  try {
    const currentLayer = await getLayer(layerId);
    await updateLayer(layerId, buildLayerUpdate(fields));
    if (fields.enabled !== currentLayer.enabled) {
      if (fields.enabled) await enableLayer(layerId);
      else await disableLayer(layerId);
    }
  } catch (error) {
    return { error: describeError(error) };
  }
  revalidatePath(`/layers/${layerId}`);
  redirect(`/layers/${layerId}`);
}

export async function createFeatureAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await getCurrentUser())) return unauthorized();
  const layerId = str(formData, "layerId");
  if (!layerId) return { error: { status: 422, message: "Missing layer id." } };
  let created: { id: string };
  try {
    created = await createFeature(layerId, buildFeatureWrite(featureFields(formData)));
  } catch (error) {
    return { error: describeError(error) };
  }
  revalidatePath(`/layers/${layerId}`);
  redirect(`/features/${created.id}`);
}

export async function updateFeatureAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await getCurrentUser())) return unauthorized();
  const featureId = str(formData, "featureId");
  if (!featureId) return { error: { status: 422, message: "Missing feature id." } };
  try {
    await updateFeature(featureId, buildFeatureWrite(featureFields(formData)));
  } catch (error) {
    return { error: describeError(error) };
  }
  revalidatePath(`/features/${featureId}`);
  redirect(`/features/${featureId}`);
}

export async function archiveFeatureAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await getCurrentUser())) return unauthorized();
  const featureId = str(formData, "featureId");
  const layerId = str(formData, "layerId");
  if (!featureId) return { error: { status: 422, message: "Missing feature id." } };
  try {
    await archiveFeature(featureId);
  } catch (error) {
    return { error: describeError(error) };
  }
  revalidatePath(`/layers/${layerId}`);
  redirect(`/layers/${layerId}`);
}

export async function bulkUpdateFeatureStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await getCurrentUser())) return unauthorized();
  const layerId = str(formData, "layerId");
  const targetValue = str(formData, "targetStatus");
  const filterValue = str(formData, "filterStatus");
  const expectedCountValue = str(formData, "expectedCount");
  const expectedCount = Number(expectedCountValue);

  if (!layerId) return { error: { status: 422, message: "Missing layer id." } };
  if (!isBatchFeatureStatus(targetValue)) {
    return { error: { status: 422, message: "Invalid target status." } };
  }
  if (filterValue && !isBatchFeatureStatus(filterValue)) {
    return { error: { status: 422, message: "Invalid status filter." } };
  }
  if (!/^\d+$/.test(expectedCountValue) || !Number.isSafeInteger(expectedCount)) {
    return { error: { status: 422, message: "Invalid preview count." } };
  }

  const targetStatus: BatchFeatureStatus = targetValue;
  const filterStatus: BatchFeatureStatus | null = filterValue
    ? (filterValue as BatchFeatureStatus)
    : null;
  let updatedCount: number;
  try {
    const result = await bulkUpdateFeatureStatuses(layerId, {
      target_status: targetStatus,
      filter_status: filterStatus,
      expected_count: expectedCount,
    });
    updatedCount = result.updated_count;
  } catch (error) {
    const actionError = describeError(error);
    if (actionError.status === 409) revalidatePath(`/layers/${layerId}`);
    return { error: actionError };
  }

  revalidatePath(`/layers/${layerId}`);
  const params = new URLSearchParams();
  if (filterStatus) params.set("status", filterStatus);
  params.set("batchUpdated", String(updatedCount));
  params.set("batchTarget", targetStatus);
  redirect(`/layers/${layerId}?${params.toString()}`);
  return null;
}

export async function deleteEmptyLayerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await getCurrentUser())) return unauthorized();
  const layerId = str(formData, "layerId");
  const confirmation = str(formData, "confirmation");
  if (!layerId) return { error: { status: 422, message: "Missing layer id." } };
  if (!confirmation) {
    return { error: { status: 422, message: "Type the layer slug to confirm." } };
  }

  try {
    await deleteEmptyLayer(layerId, confirmation);
  } catch (error) {
    return { error: describeError(error) };
  }

  revalidatePath("/layers");
  redirect("/layers");
  return null;
}
