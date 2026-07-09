import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";

export function MemoryKnowledgeSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const docsSummary = runtime.docsSummary;
  const skillCount = runtime.skills?.data.reduce(
    (total, entry) => total + entry.skills.length,
    0,
  ) ?? 0;
  const secretCount = runtime.hcodeSettings?.secretCount ?? runtime.secrets?.secrets.length ?? 0;
  const toolchainRoot = runtime.hcodeSettings?.toolchainWorkspaceRoot ?? runtime.selectedThread?.cwd ?? "not returned";

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <h2>Knowledge runtime summary</h2>
        <div className="settings-metric-grid">
          <div>
            <span>Docs</span>
            <strong>{docsSummary?.documentCount ?? 0}</strong>
          </div>
          <div>
            <span>Skills</span>
            <strong>{skillCount}</strong>
          </div>
          <div>
            <span>Secrets</span>
            <strong>{secretCount}</strong>
          </div>
          <div>
            <span>Workspace</span>
            <strong>{runtime.hcodeSettings ? "ready" : "pending"}</strong>
          </div>
        </div>
        {runtime.errors["hcodeDocs/index/summary"] ? (
          <p className="integration-note">{runtime.errors["hcodeDocs/index/summary"]}</p>
        ) : null}
      </section>

      <SettingsDataList
        title="OpenHarmony knowledge index"
        emptyLabel={runtime.errors["hcodeDocs/index/summary"] ?? "app-server 尚未返回 OpenHarmony docs index 摘要。"}
        items={docsSummary ? [
          {
            id: docsSummary.sourceRepository,
            label: "OpenHarmony docs",
            meta: docsSummary.sourceRepository,
            status: `${docsSummary.documentCount} documents`,
            details: [
              `Source commit: ${docsSummary.sourceCommit ?? "not returned"}`,
              `Search API: hcodeDocs/search`,
              `Summary API: hcodeDocs/index/summary`,
            ],
            badges: ["docs", "searchable"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Knowledge context inputs"
        emptyLabel="No knowledge context inputs returned."
        items={[
          {
            id: "workspace",
            label: "Workspace context",
            meta: toolchainRoot,
            status: runtime.selectedThread?.status ?? runtime.connection.status,
            details: [
              `Selected thread: ${runtime.selectedThread?.threadId ?? "none"}`,
              `Toolchain summary: ${runtime.hcodeSettings?.toolchainSummary ?? "not returned"}`,
            ],
            badges: ["thread", "toolchain"],
          },
          {
            id: "skills",
            label: "Skill suggestions",
            meta: `${skillCount} skills returned by skills/list`,
            status: skillCount > 0 ? "available" : "empty",
            details: [
              `Roots: ${runtime.skills?.data.map((entry) => entry.cwd).join(", ") || "not returned"}`,
            ],
            badges: ["skills"],
          },
          {
            id: "secrets",
            label: "Secret references",
            meta: `${secretCount} secret refs available to provider and bot config`,
            status: runtime.secrets ? "read" : "pending",
            details: [
              `Provider config: ${runtime.hcodeSettings?.providerConfigExists ? "exists" : "not reported"}`,
              `Bot config: ${runtime.hcodeSettings?.botConfigExists ? "exists" : "not reported"}`,
            ],
            badges: ["provider", "bot"],
          },
        ]}
      />

      <SettingsDataList
        title="Memory integration status"
        emptyLabel="No memory integration status."
        items={[
          {
            id: "user-memory",
            label: "User memory",
            meta: "No app-server memory/read API is exposed in the current runtime client.",
            status: "pending API",
          },
          {
            id: "project-memory",
            label: "Project memory",
            meta: "No app-server project-memory list/write API is exposed in the current runtime client.",
            status: "pending API",
          },
          {
            id: "memory-compiler",
            label: "Memory compiler",
            meta: "Context compilation must stay bounded before this is wired into model context.",
            status: "pending API",
          },
          {
            id: "memory-import-export",
            label: "Import / export",
            meta: "Requires real storage and app-server RPC before the client can expose actions.",
            status: "pending API",
          },
        ]}
      />
    </div>
  );
}
