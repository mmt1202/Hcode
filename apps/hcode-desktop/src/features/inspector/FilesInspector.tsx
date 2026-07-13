import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export function FilesInspector({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot;
  const changes = runtime.filesystemChanges;
  return (
    <section className="hcode-panel inspector-list-panel">
      <div className="panel-title-row"><h2>工作区文件</h2><span>{changes.length} 个事件</span></div>
      <p className="integration-note">{workspace ?? "尚未选择工作区"}</p>
      <div className="settings-data-list">
        {changes.map((change) => (
          <article className="settings-data-row" key={`${change.watchId}:${change.changedPaths.join("|")}`}>
            <div><strong>{change.changedPaths[0] ?? change.watchId}</strong><p>{change.changedPaths.length} 项文件变化</p></div>
            <span>实时</span>
          </article>
        ))}
      </div>
    </section>
  );
}
