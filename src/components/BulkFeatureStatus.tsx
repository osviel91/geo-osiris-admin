"use client";

import { useActionState, useState, type FormEvent } from "react";

import { bulkUpdateFeatureStatusAction } from "@/app/actions";
import { ErrorBanner } from "@/components/ErrorBanner";
import type {
  BatchFeatureStatus,
  FeatureStatusCounts,
} from "@/lib/types";

export function BulkFeatureStatus({
  layerId,
  layerEnabled,
  filterStatus,
  counts,
}: {
  layerId: string;
  layerEnabled: boolean;
  filterStatus: BatchFeatureStatus | null;
  counts: FeatureStatusCounts;
}) {
  const [state, formAction, pending] = useActionState(
    bulkUpdateFeatureStatusAction,
    null,
  );
  const [targetStatus, setTargetStatus] = useState<BatchFeatureStatus | "">("");
  const changedCount = targetStatus
    ? Object.entries(counts).reduce(
        (count, [status, statusCount]) =>
          status === targetStatus ? count : count + statusCount,
        0,
      )
    : 0;
  const publicationChangeCount =
    targetStatus === "published" ? changedCount : counts.published;

  const publicationNotice = publicationChangeCount
    ? layerEnabled
      ? `Public visibility will change for ${publicationChangeCount} feature${publicationChangeCount === 1 ? "" : "s"}.`
      : `Publication status will change for ${publicationChangeCount} feature${publicationChangeCount === 1 ? "" : "s"}, but this layer is disabled so public visibility will not change now.`
    : "";

  function confirmBatchChange(event: FormEvent<HTMLFormElement>) {
    if (!targetStatus || changedCount === 0) {
      event.preventDefault();
      return;
    }
    const confirmation =
      `Change status to ${targetStatus} for ${changedCount} matching feature${changedCount === 1 ? "" : "s"} across all pages?` +
      (publicationNotice ? ` ${publicationNotice}` : "");
    const confirmed = window.confirm(confirmation);
    if (!confirmed) event.preventDefault();
  }

  return (
    <form
      action={formAction}
      onSubmit={confirmBatchChange}
      className="space-y-3 rounded border bg-white p-4"
    >
      <div>
        <h3 className="font-medium">Batch status change</h3>
        <p className="text-sm text-gray-600">
          Applies to every matching feature across all pages. Archived features
          are excluded.
        </p>
      </div>
      <input type="hidden" name="layerId" value={layerId} />
      <input
        type="hidden"
        name="filterStatus"
        value={filterStatus ?? ""}
      />
      <input type="hidden" name="expectedCount" value={changedCount} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm">
          <span className="block">Set matching features to</span>
          <select
            name="targetStatus"
            value={targetStatus}
            onChange={(event) =>
              setTargetStatus(event.currentTarget.value as BatchFeatureStatus | "")
            }
            required
            className="rounded border px-2 py-1.5"
          >
            <option value="">Choose a status</option>
            <option value="draft">draft</option>
            <option value="published">published</option>
            <option value="stale">stale</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={pending || !targetStatus || changedCount === 0}
          className="rounded bg-blue-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? "Updating…" : `Change ${changedCount} feature${changedCount === 1 ? "" : "s"}`}
        </button>
      </div>
      <p aria-live="polite" className="text-sm text-gray-700">
        {targetStatus
          ? `${changedCount} matching feature${changedCount === 1 ? "" : "s"} will change to ${targetStatus}.`
          : "Choose a target status to preview the exact number of changes."}
      </p>
      {publicationNotice && targetStatus && (
        <p className="text-sm font-medium text-amber-800">{publicationNotice}</p>
      )}
      <ErrorBanner error={state?.error} />
    </form>
  );
}
