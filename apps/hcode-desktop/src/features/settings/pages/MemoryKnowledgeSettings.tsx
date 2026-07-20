import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { useState } from "react";
import type { ConversationSummary } from "../../../generated/app-server/ConversationSummary";
import type { HcodeDocsSearchResponse } from "../../../generated/app-server/v2/HcodeDocsSearchResponse";
import { SettingsDataList } from "./SettingsDataList";
import { requireDocsIndexJson } from "../../../app-server/docsIndexStore";


export function MemoryKnowledgeSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const docsSummary = runtime.docsSummary;
  const skillCount = runtime.skills?.data.reduce(
    (total, entry) => total + entry.skills.length,
    0,
  ) ?? 0;
  const secretCount = runtime.hcodeSettings?.secretCount ?? runtime.secrets?.secrets.length ?? 0;
  const toolchainRoot = runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "未返回";
  const [docsQuery, setDocsQuery] = useState("ArkTS");
  const [docsResult, setDocsResult] = useState<HcodeDocsSearchResponse | null>(null);
  const [summary, setSummary] = useState<ConversationSummary | null>(null);
  const [operationState, setOperationState] = useState<string | null>(null);

  async function searchDocs() {
    const query = docsQuery.trim();
    if (!query) {
      setOperationState("请输入文档搜索关键词");
      return;
    }

    setOperationState("正在搜索知识库...");
    try {
      const response = await runtime.searchDocs({ indexJson: requireDocsIndexJson(), limit: 8, query });
      setDocsResult(response);
      setOperationState(`已返回 ${response.results.length} 条真实文档结果`);
    } catch (error) {
      setDocsResult(null);
      setOperationState(error instanceof Error ? error.message : "文档搜索失败");
    }
  }

  async function readConversationSummary() {
    if (!runtime.selectedThreadId) {
      setOperationState("请先选择真实任务");
      return;
    }

    setOperationState("正在读取会话摘要...");
    try {
      const response = await runtime.readConversationSummary({ conversationId: runtime.selectedThreadId });
      setSummary(response.summary);
      setOperationState("会话摘要已返回");
    } catch (error) {
      setSummary(null);
      setOperationState(error instanceof Error ? error.message : "会话摘要读取失败");
    }
  }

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
            <strong>{runtime.hcodeSettings ? "ready" : "未返回"}</strong>
          </div>
        </div>
        {runtime.errors["hcodeDocs/index/summary"] ? (
          <p className="integration-note">{runtime.errors["hcodeDocs/index/summary"]}</p>
        ) : null}
        {operationState ? <p className="integration-note">{operationState}</p> : null}
      </section>

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Knowledge actions</h2>
            <p>从真实 docs index 和当前任务读取知识上下文，不使用静态条目。</p>
          </div>
          <button type="button" onClick={() => void readConversationSummary()}>
            读取会话摘要
          </button>
        </header>
        <div className="settings-inline-form single">
          <label>
            <span>Docs query</span>
            <input value={docsQuery} onChange={(event) => setDocsQuery(event.target.value)} />
          </label>
          <button type="button" onClick={() => void searchDocs()}>
            搜索 docs
          </button>
        </div>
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
              `Source commit: ${docsSummary.sourceCommit ?? "未返回"}`,
              `Search API: hcodeDocs/search`,
              `Summary API: hcodeDocs/index/summary`,
            ],
            badges: ["docs", "searchable"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Docs search results"
        emptyLabel="尚未执行真实 docs 搜索。"
        items={(docsResult?.results ?? []).map((item) => ({
          id: item.relativePath,
          label: item.title,
          meta: item.snippet,
          status: item.score.toFixed(1),
          details: [
            `Path: ${item.relativePath}`,
            `Headings: ${item.headings.join(", ") || "none"}`,
            `Source URL: ${item.sourceUrl}`,
          ],
          badges: item.matchedTerms,
        }))}
      />

      <SettingsDataList
        title="Conversation summary"
        emptyLabel="尚未读取当前任务摘要。"
        items={summary ? [
          {
            id: String(summary.conversationId),
            label: summary.preview || String(summary.conversationId),
            meta: summary.cwd,
            status: summary.modelProvider,
            details: [
              `Path: ${summary.path}`,
              `Source: ${summary.source}`,
              `CLI: ${summary.cliVersion}`,
              `Timestamp: ${summary.timestamp ?? "--"}`,
              `Updated: ${summary.updatedAt ?? "--"}`,
              `Git branch: ${summary.gitInfo?.branch ?? "--"}`,
              `Git sha: ${summary.gitInfo?.sha ?? "--"}`,
            ],
            badges: ["getConversationSummary"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Knowledge context inputs"
        emptyLabel="app-server 尚未返回知识上下文输入。"
        items={[
          {
            id: "workspace",
            label: "Workspace context",
            meta: toolchainRoot,
            status: runtime.selectedThread?.status ?? runtime.connection.status,
            details: [
              `Selected thread: ${runtime.selectedThread?.threadId ?? "none"}`,
              `Toolchain summary: ${runtime.hcodeSettings?.toolchainSummary ?? "未返回"}`,
            ],
            badges: ["thread", "toolchain"],
          },
          {
            id: "skills",
            label: "Skill suggestions",
            meta: `${skillCount} skills returned by skills/list`,
            status: skillCount > 0 ? "available" : "empty",
            details: [
              `Roots: ${runtime.skills?.data.map((entry) => entry.cwd).join(", ") || "未返回"}`,
            ],
            badges: ["skills"],
          },
          {
            id: "secrets",
            label: "Secret references",
            meta: `${secretCount} secret refs available to provider and bot config`,
            status: runtime.secrets ? "已读取" : "未返回",
            details: [
              `Provider config: ${runtime.hcodeSettings?.providerConfigExists ? "exists" : "未返回"}`,
              `Bot config: ${runtime.hcodeSettings?.botConfigExists ? "exists" : "未返回"}`,
            ],
            badges: ["provider", "bot"],
          },
        ]}
      />

      <SettingsDataList
        title="记忆集成状态"
        emptyLabel="没有记忆集成状态。"
        items={[
          {
            id: "user-memory",
            label: "User memory",
            meta: "app-server 已暴露 thread/memoryMode/set 与 memory/reset；读取侧通过任务 item memoryCitation 展示。",
            status: runtime.connection.status,
          },
          {
            id: "project-memory",
            label: "Project memory",
            meta: `Workspace: ${toolchainRoot}`,
            status: runtime.selectedThread ? "task selected" : "waiting",
          },
          {
            id: "memory-compiler",
            label: "Memory compiler",
            meta: "记忆进入上下文时由 HCode runtime 管理边界，客户端只展示引用和状态。",
            status: "bounded",
          },
          {
            id: "memory-import-export",
            label: "Import / export",
            meta: "清理入口走 memory/reset；导入导出必须来自真实存储和 app-server 状态。",
            status: "managed",
          },
        ]}
      />
    </div>
  );
}
