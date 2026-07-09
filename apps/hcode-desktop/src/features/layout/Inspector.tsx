import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { ContextStatsPanel } from "../hcode/ContextStatsPanel";
import { HarmonyInspector } from "../hcode/HarmonyInspector";

export function Inspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const [tab, setTab] = useState<"hcode" | "stats">("stats");
  const approvals = runtime.pendingApprovals.filter(
    (approval) => approval.threadId === runtime.selectedThread?.threadId,
  );
  const mcpServers = runtime.mcpServers?.data ?? [];
  const skillCount = runtime.skills?.data.reduce((total, entry) => total + entry.skills.length, 0) ?? 0;
  const pluginCount = runtime.plugins?.marketplaces.reduce(
    (total, marketplace) => total + marketplace.plugins.length,
    0,
  ) ?? 0;

  return (
    <aside className="inspector" role="complementary" aria-label="HCode Inspector">
      <header className="inspector-title">
        <div>
          <h2>上下文与成本</h2>
          <span>{runtime.connection.status === "connected" ? "真实 app-server" : runtime.connection.status}</span>
        </div>
      </header>
      <div className="inspector-tabs">
        <button
          type="button"
          onClick={() => setTab("stats")}
          aria-pressed={tab === "stats"}
        >
          上下文
        </button>
        <button
          type="button"
          onClick={() => setTab("hcode")}
          aria-pressed={tab === "hcode"}
        >
          HCode
        </button>
      </div>
      {approvals.length > 0 ? (
        <section className="hcode-panel approval-inspector">
          <h3>待审批</h3>
          {approvals.map((approval) => (
            <article key={approval.id}>
              <strong>{approval.title}</strong>
              <p>{approval.description}</p>
              <div className="approval-actions">
                <button type="button" onClick={() => runtime.answerApproval(approval.id, "accept")}>允许</button>
                <button type="button" onClick={() => runtime.answerApproval(approval.id, "decline")}>拒绝</button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      {tab === "stats" ? (
        <>
          <ContextStatsPanel runtime={runtime} />
          <section className="hcode-panel inspector-list-panel">
            <h3>活动工具</h3>
            <dl>
              <div>
                <dt>MCP servers</dt>
                <dd>{mcpServers.length}</dd>
              </div>
              <div>
                <dt>Skills</dt>
                <dd>{skillCount}</dd>
              </div>
              <div>
                <dt>Plugins</dt>
                <dd>{pluginCount}</dd>
              </div>
            </dl>
            <div className="settings-data-list">
              {mcpServers.slice(0, 4).map((server) => (
                <article className="settings-data-row" key={server.name}>
                  <div>
                    <strong>{server.serverInfo?.title ?? server.name}</strong>
                    <p>{Object.keys(server.tools).length} tools · {server.resources.length} resources</p>
                  </div>
                  <span>{server.authStatus}</span>
                </article>
              ))}
            </div>
          </section>
          <section className="hcode-panel inspector-list-panel">
            <h3>机器人接入</h3>
            <dl>
              <div>
                <dt>飞书</dt>
                <dd>{runtime.botConfig?.exists ? "可配置" : "未启用"}</dd>
              </div>
              <div>
                <dt>企业微信</dt>
                <dd>{runtime.botConfig?.exists ? "可配置" : "未启用"}</dd>
              </div>
              <div>
                <dt>QQ</dt>
                <dd>{runtime.botConfig?.exists ? "可配置" : "未启用"}</dd>
              </div>
            </dl>
          </section>
        </>
      ) : <HarmonyInspector runtime={runtime} />}
    </aside>
  );
}
