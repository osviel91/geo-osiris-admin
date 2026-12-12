import { CredentialForm } from "@/components/CredentialForm";
import { ErrorBanner } from "@/components/ErrorBanner";
import { RevokeCredentialButton } from "@/components/RevokeCredentialButton";
import { describeError } from "@/lib/errors";
import { listMcpCredentials } from "@/lib/geo-api";
import type { McpCredential, Page } from "@/lib/types";

export const dynamic = "force-dynamic";

function timestamp(value: string | null): string {
  return value ? new Date(value).toLocaleString() : "—";
}

export default async function AgentsPage() {
  let credentials: Page<McpCredential>;
  try {
    credentials = await listMcpCredentials();
  } catch (error) {
    return (
      <section className="space-y-4">
        <h1 className="text-xl font-semibold">Agent credentials</h1>
        <ErrorBanner error={describeError(error)} />
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">Agent credentials</h1>

      <CredentialForm />

      {credentials.items.length === 0 ? (
        <p className="text-sm text-gray-600">No agent credentials yet.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b text-left text-gray-600">
              <th className="py-2">Name</th>
              <th className="py-2">Client ID</th>
              <th className="py-2">Scope</th>
              <th className="py-2">Created</th>
              <th className="py-2">State</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {credentials.items.map((credential) => {
              const active = credential.revoked_at === null;
              return (
                <tr key={credential.id} className="border-b align-top">
                  <td className="py-2">{credential.name}</td>
                  <td className="py-2">
                    <code className="text-xs">{credential.client_id}</code>
                  </td>
                  <td className="py-2">{credential.mode}</td>
                  <td className="py-2">
                    {timestamp(credential.created_at)}
                    <div className="text-xs text-gray-500">by {credential.created_by}</div>
                  </td>
                  <td className="py-2">
                    {active ? (
                      <span className="inline-block rounded border border-green-300 px-2 py-0.5 text-xs font-medium text-green-800">
                        Active
                      </span>
                    ) : (
                      <span className="inline-block rounded border border-gray-300 px-2 py-0.5 text-xs font-medium text-gray-600">
                        Revoked
                      </span>
                    )}
                    {!active && (
                      <div className="text-xs text-gray-500">
                        {timestamp(credential.revoked_at)} by {credential.revoked_by}
                      </div>
                    )}
                  </td>
                  <td className="py-2">
                    {active && (
                      <RevokeCredentialButton
                        credentialId={credential.id}
                        name={credential.name}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
