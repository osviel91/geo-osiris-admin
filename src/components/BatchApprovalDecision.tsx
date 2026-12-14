"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ErrorBanner } from "@/components/ErrorBanner";
import type { ActionError } from "@/lib/errors";
import type { ImportApprovalBatch } from "@/lib/types";

export function BatchApprovalDecision({ batch }: { batch: ImportApprovalBatch }) {
  const router = useRouter();
  const [error, setError] = useState<ActionError | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const totalRows = batch.items.reduce((sum, item) => sum + item.row_count, 0);

  async function decide(decision: "approve" | "reject", decisionReason?: string) {
    setBusy(decision);
    setError(null);
    try {
      const response = await fetch("/api/approvals/batch-decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batch_id: batch.id,
          decision,
          reason: decisionReason,
        }),
      });
      const payload = (await response.json()) as
        | { ok: true }
        | { ok: false; error: ActionError };
      if (!payload.ok) {
        setError(payload.error);
        return;
      }
      router.refresh();
    } catch {
      setError({ status: 503, message: "Decision failed: admin server unavailable" });
    } finally {
      setBusy(null);
    }
  }

  function confirmApprove() {
    const manifest = batch.items.map(
      (item) => `${item.layer_name} — ${item.filename} (${item.row_count} rows)`,
    );
    const detail = [
      `Batch fingerprint: ${batch.fingerprint}`,
      `Imports: ${batch.items.length}`,
      `Rows: ${totalRows}`,
      `Requested output: ${batch.requested_status}`,
      ...manifest,
      "",
      "Approve this exact batch? This does not execute the publisher or make data visible.",
    ].join("\n");
    if (window.confirm(detail)) void decide("approve");
  }

  return (
    <div className="space-y-3 rounded border p-3">
      <ErrorBanner error={error ?? undefined} />
      <p className="text-sm text-gray-700">
        One decision covers all {batch.items.length} imports in this frozen batch. Approval
        does not execute the publisher; a human must invoke the isolated publisher once.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={confirmApprove}
          disabled={busy !== null}
          className="rounded bg-green-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy === "approve" ? "Approving…" : "Approve entire batch"}
        </button>
        <button
          type="button"
          onClick={() => setRejecting((value) => !value)}
          disabled={busy !== null}
          className="rounded border border-red-600 px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-50"
        >
          Reject batch
        </button>
      </div>
      {rejecting && (
        <div className="space-y-2">
          <label className="block text-sm text-gray-700" htmlFor="batch-reject-reason">
            Reason (optional, max 1000 characters)
          </label>
          <textarea
            id="batch-reject-reason"
            value={reason}
            maxLength={1000}
            rows={3}
            onChange={(event) => setReason(event.target.value)}
            className="w-full rounded border p-2 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Reject all ${batch.items.length} imports in this batch?`)) {
                void decide("reject", reason || undefined);
              }
            }}
            disabled={busy !== null}
            className="rounded bg-red-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy === "reject" ? "Rejecting…" : "Confirm batch rejection"}
          </button>
        </div>
      )}
    </div>
  );
}
