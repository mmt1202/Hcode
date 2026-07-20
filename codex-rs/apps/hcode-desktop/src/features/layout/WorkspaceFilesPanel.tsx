import { useEffect, useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import type { FsReadDirectoryEntry } from '@generated/app-server/v2/FsReadDirectoryEntry';

export default function WorkspaceFilesPanel() {
  const { methods } = useAppServer();
  const workspace = useAppStore((state) => state.selectedProjectCwd);
  const [path, setPath] = useState<string | null>(workspace);
  const [entries, setEntries] = useState<FsReadDirectoryEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => setPath(workspace), [workspace]);

  useEffect(() => {
    if (!methods || !path) {
      setEntries([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void methods.fsReadDirectory({ path })
      .then((response) => {
        if (!cancelled) setEntries(response.entries);
      })
      .catch((cause: Error) => {
        if (!cancelled) setError(cause.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [methods, path]);

  if (!workspace) {
    return <p className="inspector-empty">先从左侧打开一个项目目录。</p>;
  }

  const parent = path?.replace(/[\\/][^\\/]+$/, '') ?? workspace;
  const openEntry = (entry: FsReadDirectoryEntry) => {
    if (entry.isDirectory && path) setPath(`${path.replace(/[\\/]$/, '')}/${entry.fileName}`);
  };

  return (
    <section className="workspace-files-panel">
      <div className="inspector-path truncate" title={path ?? workspace}>{path ?? workspace}</div>
      {path !== workspace && <button className="btn btn-ghost btn-sm" onClick={() => setPath(parent)}>← 上一级</button>}
      {loading && <p className="inspector-empty">正在读取文件…</p>}
      {error && <p className="inspector-error">无法读取目录：{error}</p>}
      {!loading && !error && entries.map((entry) => (
        <button className="file-row" key={entry.fileName} onClick={() => openEntry(entry)} disabled={!entry.isDirectory}>
          <span>{entry.isDirectory ? '▱' : '—'}</span>
          <span className="truncate">{entry.fileName}</span>
        </button>
      ))}
      {!loading && !error && entries.length === 0 && <p className="inspector-empty">该目录为空。</p>}
    </section>
  );
}
