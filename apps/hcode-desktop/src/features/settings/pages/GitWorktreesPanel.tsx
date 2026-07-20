import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";

type WorktreeEntry = {
  branch: string | null;
  detached: boolean;
  head: string | null;
  path: string;
  prunable: string | null;
};

function parseWorktrees(output: string) {
  return output.trim().split(/\r?\n\r?\n/).flatMap((block): WorktreeEntry[] => {
    const lines = block.split(/\r?\n/);
    const path = lines.find((line) => line.startsWith("worktree "))?.slice(9).trim();
    if (!path) return [];
    const branchRef = lines.find((line) => line.startsWith("branch "))?.slice(7).trim() ?? null;
    return [{
      branch: branchRef?.replace(/^refs\/heads\//, "") ?? null,
      detached: lines.includes("detached"),
      head: lines.find((line) => line.startsWith("HEAD "))?.slice(5).trim() ?? null,
      path,
      prunable: lines.find((line) => line.startsWith("prunable "))?.slice(9).trim() ?? null,
    }];
  });
}

export function GitWorktreesPanel({ onOpenWorkspace, runtime }: {
  onOpenWorkspace: (cwd: string | null, view?: string) => void;
  runtime: AppServerRuntimeController;
}) {
  const cwd = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const [entries, setEntries] = useState<WorktreeEntry[]>([]);
  const [branch, setBranch] = useState("");
  const [baseRef, setBaseRef] = useState("HEAD");
  const [targetPath, setTargetPath] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [removeConfirmation, setRemoveConfirmation] = useState<string | null>(null);

  async function refresh() {
    if (!cwd) return;
    setStatus("正在读取 Git 工作树…");
    try {
      const response = await runtime.executeCommand({
        command: ["git", "worktree", "list", "--porcelain"],
        cwd,
        outputBytesCap: 200_000,
        timeoutMs: 30_000,
      });
      if (response.exitCode !== 0) throw new Error(response.stderr || "git worktree list 失败");
      const nextEntries = parseWorktrees(response.stdout);
      setEntries(nextEntries);
      setStatus(`已读取 ${nextEntries.length} 个真实工作树`);
    } catch (error) {
      setEntries([]);
      setStatus(error instanceof Error ? error.message : "读取工作树失败");
    }
  }

  useEffect(() => {
    void refresh();
  }, [cwd]);

  async function addWorktree() {
    const nextBranch = branch.trim();
    const nextPath = targetPath.trim();
    if (!cwd || !nextBranch || !nextPath) return;
    setStatus("正在创建 Git 工作树…");
    try {
      const response = await runtime.executeCommand({
        command: ["git", "worktree", "add", "-b", nextBranch, nextPath, baseRef.trim() || "HEAD"],
        cwd,
        outputBytesCap: 200_000,
        timeoutMs: 120_000,
      });
      if (response.exitCode !== 0) throw new Error(response.stderr || response.stdout || "git worktree add 失败");
      setBranch("");
      setTargetPath("");
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "创建工作树失败");
    }
  }

  async function removeWorktree(path: string) {
    if (removeConfirmation !== path) {
      setRemoveConfirmation(path);
      setStatus("再次点击删除以确认；工作区中的未提交变更不会被强制删除");
      return;
    }
    setStatus("正在删除 Git 工作树…");
    try {
      const response = await runtime.executeCommand({
        command: ["git", "worktree", "remove", path],
        cwd,
        outputBytesCap: 200_000,
        timeoutMs: 120_000,
      });
      if (response.exitCode !== 0) throw new Error(response.stderr || response.stdout || "git worktree remove 失败");
      setRemoveConfirmation(null);
      await refresh();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "删除工作树失败");
    }
  }

  return (
    <section className="settings-field-group">
      <header className="settings-card-header">
        <div><h2>Git 工作树</h2><p>通过真实 command/exec 管理当前仓库的并行工作目录，不绕过现有执行边界。</p></div>
        <button type="button" disabled={!cwd} onClick={() => void refresh()}>刷新</button>
      </header>
      {status ? <p className="integration-note">{status}</p> : null}
      <div className="settings-inline-form">
        <label><span>新分支</span><input value={branch} onChange={(event) => setBranch(event.target.value)} placeholder="feature/harmony-page" /></label>
        <label><span>工作树目录</span><input value={targetPath} onChange={(event) => setTargetPath(event.target.value)} placeholder="绝对路径" /></label>
        <label><span>基准引用</span><input value={baseRef} onChange={(event) => setBaseRef(event.target.value)} placeholder="HEAD" /></label>
        <button type="button" disabled={!cwd || !branch.trim() || !targetPath.trim()} onClick={() => void addWorktree()}>创建工作树</button>
      </div>
      <div className="settings-data-list">
        {entries.map((entry) => {
          const isCurrent = entry.path.replace(/\\/g, "/").toLowerCase() === cwd.replace(/\\/g, "/").toLowerCase();
          return (
            <article className="settings-data-row" key={entry.path}>
              <div>
                <strong>{entry.branch ?? (entry.detached ? "detached HEAD" : "未返回分支")}</strong>
                <p>{entry.path}</p>
                <small>{entry.head?.slice(0, 12) ?? "no HEAD"}{entry.prunable ? ` · prunable: ${entry.prunable}` : ""}</small>
              </div>
              <div className="settings-row-actions">
                <button type="button" onClick={() => onOpenWorkspace(entry.path, "transcript")}>打开</button>
                <button type="button" disabled={isCurrent} onClick={() => void removeWorktree(entry.path)}>{removeConfirmation === entry.path ? "确认删除" : "删除"}</button>
              </div>
            </article>
          );
        })}
        {!entries.length ? <p className="integration-note">当前未返回 Git 工作树。</p> : null}
      </div>
    </section>
  );
}
