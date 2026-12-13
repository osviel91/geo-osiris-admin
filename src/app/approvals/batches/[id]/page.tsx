import Link from "next/link";
import type { ReactNode } from "react";

import { BatchApprovalDecision } from "@/components/BatchApprovalDecision";
import { ErrorBanner } from "@/components/ErrorBanner";
import {
  approvalStateExplanation,
  approvalStateLabel,
  canDecideApproval,
  shortFingerprint,
} from "@/lib/approval";
import { describeError } from "@/lib/errors";
import { getApprovalBatch } from "@/lib/geo-api";
import type { ImportApprovalBatch } from "@/lib/types";

export const dynamic = "force-dynamic";

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString() : "—";
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-gray-500">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function total(
  batch: ImportApprovalBatch,
  field: "row_count" | "valid_count" | "invalid_count" | "candidate_count" | "resolved_candidate_count" | "unresolved_candidate_count",
): number {
  return batch.items.reduce((sum, item) => sum + item[field], 0);
}

export default async function ApprovalBatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let batch: ImportApprovalBatch;
  try {
    batch = await getApprovalBatch(id);
  } catch (error) {
    return (
      <section className="space-y-4">
        <Link className="text-sm text-blue-700 hover:underline" href="/approvals/batches">
          ← Batch approvals
        </Link>
        <ErrorBanner error={describeError(error)} />
      </section>
    );
  }

  const decidable = canDecideApproval(batch.state);
  const stateMessage =
    batch.state === "approved"
      ? "Approved does not execute this batch. A human must still invoke the isolated publisher once."
      : batch.state === "executed"
        ? "The publisher executed this batch. Features are publicly visible only when their status is published and the target layer is enabled."
        : batch.state === "stale"
          ? "At least one member changed after this batch was requested. Nothing from this stale batch can be executed; request a new batch for the updated snapshots."
          : approvalStateExplanation(batch.state);

  return (
    <section className="space-y-6">
      <div>
        <Link className="text-sm text-blue-700 hover:underline" href="/approvals/batches">
          ← Batch approvals
        </Link>
        <h1 className="text-xl font-semibold">Batch {shortFingerprint(batch.id)}</h1>
        <p className="text-sm text-gray-600">
          {approvalStateLabel(batch.state)} · requested by {batch.requester} · {formatDate(batch.requested_at)}
        </p>
      </div>

      <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <p className="font-medium">
          This approval covers exactly {batch.items.length} imports and {total(batch, "row_count")} rows.
        </p>
        <p>
          Requested output: <strong>{batch.requested_status}</strong>. Approval authorizes this
          frozen manifest; it does not execute the publisher. Public visibility also requires
          published features and an enabled layer.
        </p>
        <p className="font-mono text-xs">Batch fingerprint: {shortFingerprint(batch.fingerprint)}</p>
        <details className="text-xs">
          <summary className="cursor-pointer">Full batch fingerprint</summary>
          <code className="break-all">{batch.fingerprint}</code>
        </details>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded border bg-white p-4 text-sm md:grid-cols-4">
        <Field label="Requested output">{batch.requested_status}</Field>
        <Field label="Imports">{batch.items.length}</Field>
        <Field label="Rows">{total(batch, "row_count")}</Field>
        <Field label="Valid">{total(batch, "valid_count")}</Field>
        <Field label="Invalid">{total(batch, "invalid_count")}</Field>
        <Field label="Candidates">{total(batch, "candidate_count")}</Field>
        <Field label="Resolved candidates">{total(batch, "resolved_candidate_count")}</Field>
        <Field label="Unresolved candidates">{total(batch, "unresolved_candidate_count")}</Field>
        <Field label="Expires">{formatDate(batch.expires_at)}</Field>
        <Field label="Approver">{batch.approver ?? "—"}</Field>
        <Field label="Decided">{formatDate(batch.approved_at)}</Field>
        <Field label="Executor">{batch.executor ?? "—"}</Field>
        <Field label="Executed">{formatDate(batch.executed_at)}</Field>
        {batch.rejection_reason && <Field label="Rejection reason">{batch.rejection_reason}</Field>}
        {batch.failure_reason && <Field label="Failure">{batch.failure_reason}</Field>}
      </dl>

      {stateMessage && (
        <p className="rounded border bg-white p-3 text-sm text-gray-700">{stateMessage}</p>
      )}

      {decidable && <BatchApprovalDecision batch={batch} />}

      <div className="space-y-3">
        <h2 className="text-lg font-medium">Frozen batch members</h2>
        <p className="text-sm text-gray-600">
          The fingerprint and counts below are the review snapshot. Open an import for its detailed rows.
        </p>
        <div className="overflow-x-auto rounded border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-3 py-2">Layer</th>
                <th className="px-3 py-2">File</th>
                <th className="px-3 py-2">Rows / issues</th>
                <th className="px-3 py-2">Fingerprint</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {batch.items.map((item) => (
                <tr key={item.import_id} className="border-b last:border-b-0">
                  <td className="px-3 py-2">
                    <Link className="font-medium text-blue-700 hover:underline" href={`/layers/${item.layer_id}`}>
                      {item.layer_name}
                    </Link>
                    <span className="block text-xs text-gray-500">{item.layer_slug}</span>
                  </td>
                  <td className="px-3 py-2">
                    {item.filename}
                    <span className="block text-xs text-gray-500">{item.format.toUpperCase()}</span>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <div>{item.row_count} total · {item.valid_count} valid · {item.invalid_count} invalid</div>
                    <div>{item.candidate_count} candidates · {item.unresolved_candidate_count} unresolved</div>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    <details>
                      <summary className="cursor-pointer">{shortFingerprint(item.fingerprint)}</summary>
                      <code className="break-all">{item.fingerprint}</code>
                    </details>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Link className="text-blue-700 hover:underline" href={`/imports/${item.import_id}`}>
                      Inspect import
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Link className="text-sm text-blue-700 hover:underline" href="/help/import-workflow">
        How approval, execution, and visibility differ
      </Link>
    </section>
  );
}
