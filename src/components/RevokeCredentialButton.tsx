"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ErrorBanner } from "@/components/ErrorBanner";
import type { ActionError } from "@/lib/errors";

export function RevokeCredentialButton({
  credentialId,
  name,
}: {
  credentialId: string;
  name: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);

  async function revoke() {
    if (
      !window.confirm(
        `Revoke the "${name}" credential? Existing clients using it will lose access.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/mcp-credentials/${credentialId}/revoke`, {
        method: "POST",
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
      setError({ status: 503, message: "Revoke failed: admin server unavailable" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <ErrorBanner error={error ?? undefined} />
      <button
        type="button"
        onClick={() => void revoke()}
        disabled={busy}
        className="rounded border border-red-400 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        {busy ? "Revoking…" : "Revoke"}
      </button>
    </div>
  );
}
