"use client";

import { useActionState, useState, type FormEvent } from "react";

import { deleteEmptyLayerAction } from "@/app/actions";
import { ErrorBanner } from "@/components/ErrorBanner";

export function DeleteEmptyLayer({
  layerId,
  layerSlug,
  enabled,
  featureCount,
}: {
  layerId: string;
  layerSlug: string;
  enabled: boolean;
  featureCount: number;
}) {
  const [state, formAction, pending] = useActionState(deleteEmptyLayerAction, null);
  const [confirmation, setConfirmation] = useState("");

  if (featureCount > 0) {
    return (
      <p className="text-sm text-gray-600">
        Remove all features before deleting this layer.
      </p>
    );
  }
  if (enabled) {
    return (
      <p className="text-sm text-gray-600">
        Disable and save this layer before deleting it.
      </p>
    );
  }

  function confirmDeletion(event: FormEvent<HTMLFormElement>) {
    if (confirmation !== layerSlug) {
      event.preventDefault();
      return;
    }
    if (
      !window.confirm(
        `Permanently delete layer “${layerSlug}”? This cannot be undone. Features, imports, approvals, or sources will not be deleted with it.`,
      )
    ) {
      event.preventDefault();
    }
  }

  return (
    <form
      action={formAction}
      onSubmit={confirmDeletion}
      className="space-y-3 rounded border border-red-300 bg-red-50 p-4"
    >
      <div>
        <h2 className="font-medium text-red-800">Delete empty layer</h2>
        <p className="text-sm text-gray-600">
          Deletion is permanent. The layer must have no features, imports,
          approvals, or sources; related records are never cascade-deleted.
        </p>
      </div>
      <input type="hidden" name="layerId" value={layerId} />
      <label className="block space-y-1 text-sm">
        <span>Type the layer slug to confirm: {layerSlug}</span>
        <input
          name="confirmation"
          value={confirmation}
          onChange={(event) => setConfirmation(event.currentTarget.value)}
          autoComplete="off"
          required
          maxLength={100}
          className="w-full rounded border px-2 py-1.5"
        />
      </label>
      <button
        type="submit"
        disabled={pending || confirmation !== layerSlug}
        className="rounded bg-red-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Deleting…" : "Delete layer"}
      </button>
      <ErrorBanner error={state?.error} />
    </form>
  );
}
