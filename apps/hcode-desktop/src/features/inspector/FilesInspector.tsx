import { ChevronLeft, File, Folder, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { FsReadDirectoryEntry } from "../../generated/app-server/v2/FsReadDirectoryEntry";

const MAX_ENTRIES = 500;
const MAX_PREVIEW_CHARS = 20_000;

function joinPath(parent: string, child: string) {
  const separator = parent.includes("\\") && !parent.includes("/") ? "\\" : "/";
  return `${parent.replace(/[\\/]$/, "")}${separator}${child}`;
}

function decodeText(dataBase64: string) {
  const binary = atob(dataBase64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  if (bytes.some((byte) => byte === 0)) return null;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const replacementCount = [...text].filter((character) => character === "�").length;
  return replacementCount > Math.max(4, text.length / 100) ? null : text;
}

export function FilesInspector({ initialLine, initialPath, runtime }: { initialLine?: number; initialPath?: string; runtime: AppServerRuntimeController }) {
  const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot;
  const [pathStack, setPathStack] = useState<string[]>(workspace ? [workspace] : []);
  const [entries, setEntries] = useState<FsReadDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ binary: boolean; focusLine?: number; path: string; text: string; truncated: boolean } | null>(null);
  const previewRef = useRef<HTMLPreElement>(null);
  const currentPath = pathStack[pathStack.length - 1] ?? workspace ?? "";
  const sortedEntries = useMemo(() => [...entries]
    .sort((left, right) => Number(right.isDirectory) - Number(left.isDirectory) || left.fileName.localeCompare(right.fileName))
    .slice(0, MAX_ENTRIES), [entries]);

  async function readDirectory(path: string) {
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const response = await runtime.readFsDirectory({ path });
      setEntries(response.entries);
      return true;
    } catch (reason) {
      setEntries([]);
      setError(reason instanceof Error ? reason.message : "无法读取目录");
      return false;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!workspace) {
      setEntries([]);
      setPathStack([]);
      return;
    }
    setPathStack([workspace]);
    void readDirectory(workspace);
  }, [workspace]);

  useEffect(() => {
    if (!initialPath) return;
    const separator = initialPath.includes("\\") ? "\\" : "/";
    const parent = initialPath.slice(0, Math.max(0, initialPath.lastIndexOf(separator))) || workspace || "";
    if (parent) { setPathStack([workspace, parent].filter((value, index, values): value is string => Boolean(value) && values.indexOf(value) === index)); void readDirectory(parent); }
    void openFilePath(initialPath, initialLine);
  }, [initialPath, initialLine]);

  useEffect(() => {
    if (!preview?.focusLine) return;
    requestAnimationFrame(() => previewRef.current?.querySelector<HTMLElement>(".focused")?.scrollIntoView({ block: "center" }));
  }, [preview?.focusLine, preview?.path]);

  async function openDirectory(entry: FsReadDirectoryEntry) {
    const path = joinPath(currentPath, entry.fileName);
    if (await readDirectory(path)) setPathStack((current) => [...current, path]);
  }

  async function goBack() {
    if (pathStack.length <= 1) return;
    const nextStack = pathStack.slice(0, -1);
    if (await readDirectory(nextStack[nextStack.length - 1])) setPathStack(nextStack);
  }

  async function openFile(entry: FsReadDirectoryEntry) {
    const path = joinPath(currentPath, entry.fileName);
    await openFilePath(path);
  }

  async function openFilePath(path: string, focusLine?: number) {
    setLoading(true);
    setError(null);
    try {
      const response = await runtime.readFsFile({ path });
      const text = decodeText(response.dataBase64);
      setPreview(text === null
        ? { binary: true, focusLine, path, text: "", truncated: false }
        : { binary: false, focusLine, path, text: text.slice(0, MAX_PREVIEW_CHARS), truncated: text.length > MAX_PREVIEW_CHARS });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法读取文件");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="hcode-panel inspector-list-panel files-workbench">
      <div className="panel-title-row"><h2>工作区文件</h2><span>{entries.length > MAX_ENTRIES ? `${MAX_ENTRIES}+` : entries.length} 项</span></div>
      <div className="files-toolbar">
        <button aria-label="返回上级目录" disabled={pathStack.length <= 1 || loading} onClick={() => void goBack()} type="button"><ChevronLeft size={14} /></button>
        <code title={currentPath}>{currentPath || "尚未选择工作区"}</code>
        <button aria-label="刷新当前目录" disabled={!currentPath || loading} onClick={() => void readDirectory(currentPath)} type="button"><RefreshCw size={13} /></button>
      </div>
      {error ? <p className="files-error" role="alert">{error}</p> : null}
      <div className="files-entry-list" aria-busy={loading}>
        {sortedEntries.map((entry) => (
          <button
            aria-label={entry.isDirectory ? `打开目录 ${entry.fileName}` : `预览文件 ${entry.fileName}`}
            key={entry.fileName}
            onClick={() => void (entry.isDirectory ? openDirectory(entry) : openFile(entry))}
            type="button"
          >
            {entry.isDirectory ? <Folder size={15} /> : <File size={15} />}
            <span>{entry.fileName}</span>
            <small>{entry.isDirectory ? "目录" : "文件"}</small>
          </button>
        ))}
        {!loading && sortedEntries.length === 0 && !error ? <p className="integration-note">此目录为空。</p> : null}
      </div>
      {preview ? (
        <div className="files-preview">
          <header><strong>{preview.path.split(/[\\/]/).pop()}</strong><span>{preview.binary ? "二进制" : preview.truncated ? "文本 · 已截断" : "文本"}</span></header>
          {preview.binary ? <p className="integration-note">该文件是二进制内容，未生成虚假文本预览。</p> : <pre ref={previewRef}>{preview.text.split(/\r?\n/).map((line, index) => <span className={preview.focusLine === index + 1 ? "focused" : undefined} key={index}><i>{index + 1}</i>{line || " "}{"\n"}</span>)}</pre>}
        </div>
      ) : null}
      {runtime.filesystemChanges.length > 0 ? <p className="files-live-state">已接收 {runtime.filesystemChanges.length} 个实时文件事件</p> : null}
    </section>
  );
}
