"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ErrorBanner } from "@/components/ErrorBanner";
import type { ActionError } from "@/lib/errors";
import type { McpCredentialMode, McpCredentialWithToken } from "@/lib/types";

export function CredentialForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<McpCredentialMode>("read");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setToken(null);
    setCopied(false);
    try {
      const response = await fetch("/api/mcp-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, mode }),
        cache: "no-store",
      });
      const payload = (await response.json()) as
        | { ok: true; data: McpCredentialWithToken }
        | { ok: false; error: ActionError };
      if (!payload.ok) {
        setError(payload.error);
        return;
      }
      setToken(payload.data.token);
      setName("");
      router.refresh();
    } catch {
      setError({ status: 503, message: "Create failed: admin server unavailable" });
    } finally {
      setBusy(false);
    }
  }

  async function copyToken() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
    } catch {
      setError({ status: 0, message: "Copy failed. Select the token and copy it manually." });
    }
  }

  return (
    <form onSubmit={create} className="space-y-3 rounded border p-4">
      <h2 className="text-sm font-semibold">Create agent credential</h2>
      <ErrorBanner error={error ?? undefined} />

      <label className="block text-sm text-gray-700" htmlFor="credential-name">
        Name
      </label>
      <input
        id="credential-name"
        type="text"
        value={name}
        maxLength={100}
        onChange={(event) => setName(event.target.value)}
        className="w-full rounded border p-2 text-sm"
        placeholder="e.g. Staging import agent"
        required
      />

      <label className="block text-sm text-gray-700" htmlFor="credential-mode">
        Scope
      </label>
      <select
        id="credential-mode"
        value={mode}
        onChange={(event) => setMode(event.target.value as McpCredentialMode)}
        className="w-full rounded border p-2 text-sm"
      >
        <option value="read">Read only</option>
        <option value="staging">Staging (read + stage)</option>
      </select>

      <button
        type="submit"
        disabled={busy}
        className="rounded bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {busy ? "Creating…" : "Create credential"}
      </button>

      {token && (
        <div
          role="status"
          className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3"
        >
          <p className="text-sm font-medium text-amber-900">
            Copy this token now. It is shown only once and cannot be recovered.
          </p>
          <code className="block break-all rounded bg-white p-2 text-xs text-gray-800">
            {token}
          </code>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void copyToken()}
              className="rounded bg-amber-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {copied ? "Copied" : "Copy token"}
            </button>
            <button
              type="button"
              onClick={() => {
                setToken(null);
                setCopied(false);
              }}
              className="rounded border border-amber-600 px-3 py-1.5 text-sm font-medium text-amber-800"
            >
              Hide token
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
