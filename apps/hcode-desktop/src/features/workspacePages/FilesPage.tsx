import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { ConversationSummary } from "../../generated/app-server/ConversationSummary";
import type { FsGetMetadataResponse } from "../../generated/app-server/v2/FsGetMetadataResponse";
import type { FsReadDirectoryEntry } from "../../generated/app-server/v2/FsReadDirectoryEntry";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

type FilePreviewState =
  | {
      kind: "text";
      byteLength: number;
      lineCount: number;
      text: string;
      truncated: boolean;
    }
  | {
      kind: "binary";
      byteLength: number;
    };

function selectWorkspacePath(runtime: AppServerRuntimeController) {
  return runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
}

function joinPath(parent: string, child: string) {
  const separator = parent.includes("\\") ? "\\" : "/";
  if (parent.endsWith("/") || parent.endsWith("\\")) {
    return `${parent}${child}`;
  }

  return `${parent}${separator}${child}`;
}

function parentPath(path: string) {
  const normalized = path.replace(/\\+$/g, "").replace(/\/+$/g, "");
  if (/^[A-Za-z]:$/.test(normalized)) {
    return `${normalized}\\`;
  }

  const slash = Math.max(normalized.lastIndexOf("/"), normalized.lastIndexOf("\\"));
  if (slash <= 2 && /^[A-Za-z]:[\\/]/.test(normalized)) {
    return normalized.slice(0, 3);
  }
  if (slash <= 0) return normalized;
  return normalized.slice(0, slash);
}

function formatUnixMillis(value: number) {
  return value > 0 ? new Date(value).toLocaleString("zh-CN") : "--";
}

function decodeBase64ToBytes(dataBase64: string) {
  const binary = atob(dataBase64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function encodeTextToBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function isLikelyBinaryFile(bytes: Uint8Array) {
  if (bytes.length === 0) return false;

  let suspicious = 0;
  for (const byte of bytes) {
    if (byte === 0) return true;
    if ((byte < 7 || (byte > 14 && byte < 32)) && byte !== 9 && byte !== 10 && byte !== 13) {
      suspicious += 1;
    }
  }

  return suspicious / bytes.length > 0.1;
}

function buildFilePreview(dataBase64: string): FilePreviewState {
  const bytes = decodeBase64ToBytes(dataBase64);
  if (isLikelyBinaryFile(bytes)) {
    return {
      byteLength: bytes.byteLength,
      kind: "binary",
    };
  }

  const fullText = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const truncated = fullText.length > 20000;
  const text = truncated ? fullText.slice(0, 20000) : fullText;

  return {
    byteLength: bytes.byteLength,
    kind: "text",
    lineCount: text.length === 0 ? 0 : text.split(/\r?\n/).length,
    text,
    truncated,
  };
}

function sortEntries(entries: FsReadDirectoryEntry[]) {
  return [...entries].sort((left, right) => {
    if (left.isDirectory !== right.isDirectory) return left.isDirectory ? -1 : 1;
    return left.fileName.localeCompare(right.fileName, "zh-CN");
  });
}

function metadataItems(metadata: FsGetMetadataResponse | null, targetPath: string) {
  if (!metadata) return [];

  return [
    {
      id: `${targetPath}:kind`,
      label: targetPath,
      meta: metadata.isDirectory ? "directory" : metadata.isFile ? "file" : "other",
      status: metadata.isSymlink ? "symlink" : "normal",
      details: [
        `createdAt: ${formatUnixMillis(metadata.createdAtMs)}`,
        `modifiedAt: ${formatUnixMillis(metadata.modifiedAtMs)}`,
      ],
      badges: ["fs/getMetadata"],
    },
  ];
}

function summaryItems(summary: ConversationSummary | null) {
  if (!summary) return [];

  return [
    {
      id: String(summary.conversationId),
      label: summary.preview || String(summary.conversationId),
      meta: summary.cwd,
      status: summary.modelProvider,
      details: [
        `path: ${summary.path}`,
        `source: ${summary.source}`,
        `cliVersion: ${summary.cliVersion}`,
        `timestamp: ${summary.timestamp ?? "--"}`,
        `updatedAt: ${summary.updatedAt ?? "--"}`,
        `gitBranch: ${summary.gitInfo?.branch ?? "--"}`,
        `gitSha: ${summary.gitInfo?.sha ?? "--"}`,
        `origin: ${summary.gitInfo?.origin_url ?? "--"}`,
      ],
      badges: ["getConversationSummary"],
    },
  ];
}

export function FilesPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspacePath = useMemo(() => selectWorkspacePath(runtime), [
    runtime.connection.workspaceRoot,
    runtime.hcodeSettings?.toolchainWorkspaceRoot,
    runtime.selectedThread?.cwd,
  ]);
  const [directoryPath, setDirectoryPath] = useState(workspacePath);
  const [filePath, setFilePath] = useState("");
  const [selectedPath, setSelectedPath] = useState(workspacePath);
  const [entries, setEntries] = useState<FsReadDirectoryEntry[]>([]);
  const [preview, setPreview] = useState<FilePreviewState | null>(null);
  const [metadata, setMetadata] = useState<FsGetMetadataResponse | null>(null);
  const [summary, setSummary] = useState<ConversationSummary | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [newDirectoryPath, setNewDirectoryPath] = useState("");
  const [deleteConfirmPath, setDeleteConfirmPath] = useState<string | null>(null);
  const [copyDestinationPath, setCopyDestinationPath] = useState("");
  const [activeWatchId, setActiveWatchId] = useState<string | null>(null);

  useEffect(() => {
    if (!workspacePath) {
      setEntries([]);
      setStatus("请选择工作区后再浏览文件");
      return;
    }
    setDirectoryPath(workspacePath);
    setFilePath("");
    setSelectedPath(workspacePath);
    setPreview(null);
    setMetadata(null);
    void readDirectory(workspacePath, { silent: true });
  }, [workspacePath]);

  useEffect(() => {
    if (!runtime.selectedThreadId) {
      setSummary(null);
      return;
    }

    void readConversationSummary(runtime.selectedThreadId, { silent: true });
  }, [runtime.selectedThreadId]);

  async function readDirectory(nextPath = directoryPath, options?: { silent?: boolean }) {
    const target = nextPath.trim();
    if (!target) {
      setStatus("请输入目录绝对路径");
      return;
    }

    setSelectedPath(target);
    setDeleteConfirmPath(null);
    if (!options?.silent) {
      setStatus("正在读取目录...");
    }

    try {
      const [directoryResponse, metadataResponse] = await Promise.all([
        runtime.readFsDirectory({ path: target }),
        runtime.readFsMetadata({ path: target }),
      ]);
      setDirectoryPath(target);
      setEntries(sortEntries(directoryResponse.entries));
      setMetadata(metadataResponse);
      setFilePath("");
      setPreview(null);
      if (!options?.silent) {
        setStatus(`${directoryResponse.entries.length} entries`);
      }
    } catch (error) {
      setEntries([]);
      setMetadata(null);
      setStatus(error instanceof Error ? error.message : "目录读取失败");
    }
  }

  async function readFile(nextPath = filePath) {
    const target = nextPath.trim();
    if (!target) {
      setStatus("请输入文件绝对路径");
      return;
    }

    setStatus("正在读取文件...");
    setSelectedPath(target);
    setDeleteConfirmPath(null);
    try {
      const [fileResponse, metadataResponse] = await Promise.all([
        runtime.readFsFile({ path: target }),
        runtime.readFsMetadata({ path: target }),
      ]);
      const nextPreview = buildFilePreview(fileResponse.dataBase64);
      setFilePath(target);
      setMetadata(metadataResponse);
      setPreview(nextPreview);
      setStatus(
        nextPreview.kind === "binary"
          ? `二进制文件 ${nextPreview.byteLength} bytes`
          : `文件已读取 · ${nextPreview.lineCount} lines / ${nextPreview.byteLength} bytes`,
      );
    } catch (error) {
      setPreview(null);
      setStatus(error instanceof Error ? error.message : "文件读取失败");
    }
  }

  async function saveCurrentTextFile() {
    if (!filePath.trim() || preview?.kind !== "text") {
      setStatus("请选择已读取的文本文件");
      return;
    }
    if (preview.truncated) {
      setStatus("当前预览被截断，禁止保存以避免覆盖完整文件");
      return;
    }

    setStatus("正在写入文件...");
    try {
      await runtime.writeFsFile({ path: filePath.trim(), dataBase64: encodeTextToBase64(preview.text) });
      await readFile(filePath.trim());
      setStatus("文件已写入");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "文件写入失败");
    }
  }

  async function createDirectory() {
    const target = newDirectoryPath.trim();
    if (!target) {
      setStatus("请输入要创建的目录绝对路径");
      return;
    }

    setStatus("正在创建目录...");
    try {
      await runtime.createDirectory({ path: target, recursive: true });
      setDeleteConfirmPath(null);
      setNewDirectoryPath("");
      await readDirectory(directoryPath, { silent: true });
      setStatus("目录已创建");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "目录创建失败");
    }
  }

  async function copySelectedPath() {
    const sourcePath = selectedPath.trim();
    const destinationPath = copyDestinationPath.trim();
    if (!sourcePath || !destinationPath) {
      setStatus("请选择源路径并输入复制目标绝对路径");
      return;
    }

    setStatus("正在复制路径...");
    try {
      await runtime.copyPath({ destinationPath, recursive: true, sourcePath });
      await readDirectory(directoryPath, { silent: true });
      setStatus("路径已复制");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "路径复制失败");
    }
  }

  async function watchCurrentDirectory() {
    const target = directoryPath.trim();
    if (!target) {
      setStatus("请输入要监听的目录绝对路径");
      return;
    }

    const watchId = `hcode-files-${Date.now().toString(36)}`;
    setStatus("正在监听当前目录...");
    try {
      const response = await runtime.watchPath({ path: target, watchId });
      setActiveWatchId(watchId);
      setStatus(`已监听：${response.path}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "监听目录失败");
    }
  }

  async function unwatchCurrentDirectory() {
    if (!activeWatchId) {
      setStatus("当前没有活动的目录监听");
      return;
    }

    setStatus("正在停止监听...");
    try {
      await runtime.unwatchPath({ watchId: activeWatchId });
      setActiveWatchId(null);
      setStatus("已停止监听");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "停止监听失败");
    }
  }

  async function removeSelectedPath() {
    const target = selectedPath.trim();
    if (!target) {
      setStatus("没有选中路径");
      return;
    }
    if (target === workspacePath || target === directoryPath) {
      setStatus("不能从文件页直接删除当前工作区根目录或正在浏览的目录");
      return;
    }
    if (deleteConfirmPath !== target) {
      setDeleteConfirmPath(target);
      setStatus(`再次点击确认删除：${target}`);
      return;
    }

    setStatus("正在删除选中路径...");
    try {
      await runtime.removePath({ force: false, path: target, recursive: true });
      setDeleteConfirmPath(null);
      setPreview(null);
      setMetadata(null);
      await readDirectory(directoryPath, { silent: true });
      setStatus("路径已删除");
    } catch (error) {
      setDeleteConfirmPath(null);
      setStatus(error instanceof Error ? error.message : "删除路径失败");
    }
  }

  async function readConversationSummary(
    threadId = runtime.selectedThreadId,
    options?: { silent?: boolean },
  ) {
    if (!threadId) {
      setStatus("未选择线程，无法读取会话摘要");
      return;
    }

    if (!options?.silent) {
      setStatus("正在读取会话摘要...");
    }

    try {
      const response = await runtime.readConversationSummary({ conversationId: threadId });
      setSummary(response.summary);
      if (!options?.silent) {
        setStatus("会话摘要已读取");
      }
    } catch (error) {
      setSummary(null);
      setStatus(error instanceof Error ? error.message : "会话摘要读取失败");
    }
  }

  return (
    <div className="workspace-page files-page">
      <header className="workspace-page-header">
        <div>
          <h2>文件与会话</h2>
          <p>通过 app-server 的 fs/readDirectory、fs/readFile、fs/getMetadata 和 getConversationSummary 读取当前真实工作区。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{runtime.connection.status}</span>
          {status ? <span className="settings-state-pill">{status}</span> : null}
        </div>
      </header>

      <section className="workspace-metric-grid">
        <div>
          <span>Entries</span>
          <strong>{entries.length}</strong>
        </div>
        <div>
          <span>Selected</span>
          <strong>{metadata ? (metadata.isDirectory ? "directory" : metadata.isFile ? "file" : "other") : "--"}</strong>
        </div>
        <div>
          <span>Preview</span>
          <strong>{preview ? `${preview.kind} · ${preview.byteLength}B` : "--"}</strong>
        </div>
        <div>
          <span>Workspace</span>
          <strong>{workspacePath}</strong>
        </div>
      </section>

      <section className="file-workspace-grid">
        <div className="settings-field-group file-browser-panel">
          <header className="settings-card-header">
            <div>
              <h2>Workspace browser</h2>
              <p>{directoryPath}</p>
            </div>
            <div className="settings-button-row">
              <button type="button" onClick={() => void readDirectory(parentPath(directoryPath))}>上级</button>
              <button type="button" onClick={() => void readDirectory()}>读取</button>
              <button type="button" onClick={() => void watchCurrentDirectory()} disabled={Boolean(activeWatchId)}>监听</button>
              <button type="button" onClick={() => void unwatchCurrentDirectory()} disabled={!activeWatchId}>停止</button>
            </div>
          </header>
          <div className="settings-inline-form single">
            <label>
              <span>Directory</span>
              <input value={directoryPath} onChange={(event) => setDirectoryPath(event.target.value)} />
            </label>
            <label>
              <span>New directory</span>
              <input value={newDirectoryPath} onChange={(event) => setNewDirectoryPath(event.target.value)} />
            </label>
            <button type="button" onClick={() => void createDirectory()}>创建目录</button>
          </div>
          <div className="settings-inline-form single file-copy-form">
            <label>
              <span>Copy selected to</span>
              <input value={copyDestinationPath} onChange={(event) => setCopyDestinationPath(event.target.value)} />
            </label>
            <button type="button" onClick={() => void copySelectedPath()}>复制路径</button>
          </div>
          <div className="file-entry-list">
            {entries.map((entry) => {
              const fullPath = joinPath(directoryPath, entry.fileName);
              return (
                <button
                  key={fullPath}
                  type="button"
                  aria-pressed={selectedPath === fullPath}
                  title={fullPath}
                  onClick={() => entry.isDirectory ? void readDirectory(fullPath) : void readFile(fullPath)}
                >
                  <strong>{entry.fileName}</strong>
                  <span>{entry.isDirectory ? "directory" : entry.isFile ? "file" : "other"}</span>
                </button>
              );
            })}
            {entries.length === 0 ? <p className="integration-note">当前目录没有返回可显示条目。</p> : null}
          </div>
        </div>

        <div className="settings-field-group file-preview-panel">
          <header className="settings-card-header">
            <div>
              <h2>File preview</h2>
              <p>{filePath || "选择左侧文件或输入绝对路径"}</p>
            </div>
            <button type="button" onClick={() => void readFile()}>读取文件</button>
            <button type="button" onClick={() => void saveCurrentTextFile()} disabled={preview?.kind !== "text" || preview.truncated}>保存文本</button>
            <button
              type="button"
              className={deleteConfirmPath === selectedPath ? "danger-confirm-button" : undefined}
              onClick={() => void removeSelectedPath()}
              disabled={!selectedPath}
            >
              {deleteConfirmPath === selectedPath ? "确认删除" : "删除选中"}
            </button>
          </header>
          <div className="settings-inline-form single">
            <label>
              <span>File</span>
              <input value={filePath} onChange={(event) => setFilePath(event.target.value)} />
            </label>
          </div>
          {preview ? <div className="file-preview-meta">
            <span className="settings-state-pill">{preview.kind}</span>
            <span className="settings-state-pill">{preview.byteLength} bytes</span>
            {preview.kind === "text" ? <span className="settings-state-pill">{preview.lineCount} lines</span> : null}
            {preview.kind === "text" && preview.truncated ? <span className="settings-state-pill">preview 20k chars · read only</span> : null}
          </div> : null}
          {preview?.kind === "text" && preview.truncated ? (
            <p className="integration-note">当前文件超过文本预览上限，编辑区只读，避免把截断内容写回真实文件。</p>
          ) : null}
          {preview?.kind === "text" ? (
            <textarea
              aria-label="文件文本内容"
              className="settings-code-block file-preview-code file-preview-editor"
              readOnly={preview.truncated}
              value={preview.text}
              onChange={(event) => setPreview({ ...preview, lineCount: event.target.value.split(/\r?\n/).length, text: event.target.value })}
            />
          ) : preview?.kind === "binary" ? (
            <p className="integration-note">当前文件看起来是二进制内容，桌面端暂不直接渲染文本预览。</p>
          ) : (
            <p className="integration-note">未读取文件内容。</p>
          )}
        </div>
      </section>

      <SettingsDataList
        title="Selected path metadata"
        emptyLabel="尚未读取路径元数据。"
        items={metadataItems(metadata, selectedPath)}
      />

      <SettingsDataList
        title="Filesystem watch"
        emptyLabel="尚未收到 fs/changed 通知。"
        items={runtime.filesystemChanges.map((change) => ({
          id: change.watchId,
          label: change.watchId,
          meta: `${change.changedPaths.length} changed paths`,
          status: activeWatchId === change.watchId ? "active" : "received",
          details: change.changedPaths,
          badges: ["fs/changed"],
        }))}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Conversation summary</h2>
            <p>{runtime.selectedThreadId ?? "未选择线程"}</p>
          </div>
          <button type="button" onClick={() => void readConversationSummary()}>读取摘要</button>
        </header>
      </section>

      <SettingsDataList title="Current conversation" emptyLabel="尚未读取会话摘要。" items={summaryItems(summary)} />
    </div>
  );
}
