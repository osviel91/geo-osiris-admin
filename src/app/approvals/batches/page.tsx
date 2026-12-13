import Link from "next/link";

import { ErrorBanner } from "@/components/ErrorBanner";
import { Pagination } from "@/components/Pagination";
import { approvalStateLabel } from "@/lib/approval";
import { describeError } from "@/lib/errors";
import { listApprovalBatches } from "@/lib/geo-api";
import type { ImportApprovalBatch, Page } from "@/lib/types";

export const dynamic = "force-dynamic";

const FILTERS = [
  { label: "Active", value: "active" },
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Executed", value: "executed" },
  { label: "Rejected", value: "rejected" },
  { label: "Stale", value: "stale" },
  { label: "Expired", value: "expired" },
  { label: "Failed", value: "failed" },
  { label: "All", value: "all" },
];

function formatDate(value: string): string {
  return new Date(value).toLocaleString();
}

function total(batch: ImportApprovalBatch, field: "row_count" | "invalid_count" | "unresolved_candidate_count") {
  return batch.items.reduce((sum, item) => sum + item[field], 0);
}

export default async function ApprovalBatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; cursor?: string }>;
}) {
  const { state: stateParam, cursor } = await searchParams;
  const state = stateParam ?? "active";

  let batches: Page<ImportApprovalBatch>;
  try {
    batches = await listApprovalBatches({
      limit: 25,
      cursor,
      state: state === "all" ? null : state,
    });
  } catch (error) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-semibold">Batch approvals</h1>
        <ErrorBanner error={describeError(error)} />
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Batch approvals</h1>
          <p className="text-sm text-gray-600">
            One human decision covers one explicit, frozen batch. Publisher execution and
            public visibility are separate steps.
          </p>
        </div>
        <Link className="text-sm text-blue-700 hover:underline" href="/approvals">
          Individual approvals
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter.value}
            href={`/approvals/batches?state=${filter.value}`}
            className={`rounded border px-2 py-1 text-xs ${
              state === filter.value ? "bg-gray-800 text-white" : "hover:bg-gray-100"
            }`}
          >
            {filter.label}
          </Link>
        ))}
      </div>

      {batches.items.length === 0 ? (
        <p className="text-sm text-gray-600">No batches for this filter.</p>
      ) : (
        <div className="overflow-x-auto rounded border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-3 py-2">Batch</th>
                <th className="px-3 py-2">Requester</th>
                <th className="px-3 py-2">Requested</th>
                <th className="px-3 py-2">Expires</th>
                <th className="px-3 py-2">Output</th>
                <th className="px-3 py-2">Imports / rows</th>
                <th className="px-3 py-2">Issues</th>
                <th className="px-3 py-2">State</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {batches.items.map((batch) => (
                <tr key={batch.id} className="border-b last:border-b-0">
                  <td className="px-3 py-2 font-mono text-xs">{batch.fingerprint.slice(0, 12)}…</td>
                  <td className="px-3 py-2">{batch.requester}</td>
                  <td className="px-3 py-2 text-xs">{formatDate(batch.requested_at)}</td>
                  <td className="px-3 py-2 text-xs">{formatDate(batch.expires_at)}</td>
                  <td className="px-3 py-2">{batch.requested_status}</td>
                  <td className="px-3 py-2">
                    {batch.items.length} / {total(batch, "row_count")}
                  </td>
                  <td className="px-3 py-2">
                    {total(batch, "invalid_count")} invalid · {total(batch, "unresolved_candidate_count")} unresolved
                  </td>
                  <td className="px-3 py-2">{approvalStateLabel(batch.state)}</td>
                  <td className="px-3 py-2 text-right">
                    <Link
                      className="text-blue-700 hover:underline"
                      href={`/approvals/batches/${batch.id}`}
                    >
                      Review batch
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        basePath="/approvals/batches"
        params={{ state }}
        nextCursor={batches.next_cursor}
        hasCursor={Boolean(cursor)}
      />
    </section>
  );
}
