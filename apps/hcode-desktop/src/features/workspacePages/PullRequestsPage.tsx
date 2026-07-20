import { ExternalLink, GitPullRequestArrow, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

type PullRequestEntry = {
  author?: { login?: string } | null;
  headRefName: string;
  isDraft?: boolean;
  number: number;
  state: string;
  title: string;
  updatedAt: string;
  url: string;
};

export function PullRequestsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const cwd = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const [entries, setEntries] = useState<PullRequestEntry[]>([]);
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<string | null>(null);

  async function refresh() {
    if (!cwd) return;
    setStatus("正在通过 GitHub CLI 读取拉取请求…");
    try {
      const [auth, list] = await Promise.all([
        runtime.executeCommand({ command: ["gh", "auth", "status"], cwd, outputBytesCap: 80_000, timeoutMs: 30_000 }),
        runtime.executeCommand({
          command: ["gh", "pr", "list", "--state", "open", "--limit", "50", "--json", "number,title,state,url,headRefName,updatedAt,author,isDraft"],
          cwd,
          outputBytesCap: 500_000,
          timeoutMs: 60_000,
        }),
      ]);
      setAuthStatus([auth.stdout, auth.stderr].filter(Boolean).join("\n").trim());
      if (list.exitCode !== 0) throw new Error(list.stderr || list.stdout || "gh pr list 失败");
      const pullRequests = JSON.parse(list.stdout) as PullRequestEntry[];
      setEntries(pullRequests);
      setStatus(`已读取 ${pullRequests.length} 个开放拉取请求`);
    } catch (error) {
      setEntries([]);
      setStatus(error instanceof Error ? error.message : "读取拉取请求失败");
    }
  }

  useEffect(() => {
    void refresh();
  }, [cwd]);

  async function readChecks(number: number) {
    setStatus(`正在读取 #${number} 的 CI checks…`);
    try {
      const response = await runtime.executeCommand({
        command: ["gh", "pr", "checks", String(number)],
        cwd,
        outputBytesCap: 200_000,
        timeoutMs: 60_000,
      });
      const output = [response.stdout, response.stderr].filter(Boolean).join("\n").trim();
      setChecks((current) => ({ ...current, [number]: output || "没有返回 checks" }));
      setStatus(response.exitCode === 0 ? `#${number} checks 已刷新` : `#${number} checks 尚未全部通过`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "读取 CI checks 失败");
    }
  }

  async function checkout(number: number) {
    setStatus(`正在 checkout 拉取请求 #${number}…`);
    try {
      const response = await runtime.executeCommand({
        command: ["gh", "pr", "checkout", String(number)],
        cwd,
        outputBytesCap: 200_000,
        timeoutMs: 120_000,
      });
      if (response.exitCode !== 0) throw new Error(response.stderr || response.stdout || "gh pr checkout 失败");
      setStatus(`已 checkout 拉取请求 #${number}`);
      runtime.refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Checkout 拉取请求失败");
    }
  }

  return (
    <div className="workspace-page pull-requests-page">
      <header className="workspace-page-header">
        <div><h2>拉取请求</h2><p>通过本机 GitHub CLI 读取开放 PR、认证状态和 CI checks；不保存 GitHub token。</p></div>
        <button type="button" className="workspace-action-button" disabled={!cwd} onClick={() => void refresh()}><RefreshCw size={15} />刷新</button>
      </header>
      {status ? <p className="integration-note">{status}</p> : null}
      {authStatus ? <details className="settings-field-group"><summary>GitHub CLI 认证状态</summary><pre className="settings-code-block">{authStatus}</pre></details> : null}
      <div className="pull-request-list">
        {entries.map((entry) => (
          <article className="pull-request-card" key={entry.number}>
            <div className="pull-request-card-main">
              <GitPullRequestArrow size={18} />
              <div><strong>#{entry.number} {entry.title}</strong><p>{entry.headRefName} · {entry.author?.login ?? "unknown"} · {new Date(entry.updatedAt).toLocaleString("zh-CN")}</p></div>
              <span className="settings-state-pill">{entry.isDraft ? "draft" : entry.state.toLowerCase()}</span>
            </div>
            <div className="settings-row-actions">
              <button type="button" onClick={() => void readChecks(entry.number)}>Checks</button>
              <button type="button" onClick={() => void checkout(entry.number)}>Checkout</button>
              <a className="workspace-action-button" href={entry.url} target="_blank" rel="noreferrer">GitHub <ExternalLink size={14} /></a>
            </div>
            {checks[entry.number] ? <pre className="settings-code-block">{checks[entry.number]}</pre> : null}
          </article>
        ))}
        {!entries.length ? <div className="workspace-empty-state"><h3>没有开放的拉取请求</h3><p>如果 GitHub CLI 未登录或当前目录不是 GitHub 仓库，上方会显示真实错误。</p></div> : null}
      </div>
    </div>
  );
}
