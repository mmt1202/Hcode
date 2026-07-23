import {
  ArrowLeft,
  Bot,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Command,
  FileCode2,
  FilePlus2,
  Files,
  Folder,
  FolderOpen,
  Hammer,
  Hash,
  ImagePlus,
  Layers3,
  LoaderCircle,
  MemoryStick,
  MessageSquareText,
  Paperclip,
  Play,
  RefreshCcw,
  Search,
  Server,
  Settings2,
  Sparkles,
  Target,
  TerminalSquare,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { FsReadDirectoryEntry } from "../../generated/app-server/v2/FsReadDirectoryEntry";
import type { Thread } from "../../generated/app-server/v2/Thread";
import type { HcodeLifecycleRequest } from "../hcode/lifecycleTypes";
import { BUILT_IN_COMMANDS, type ComposerCommandId } from "./composerOrchestration";
import type { ComposerDraft, ComposerMention } from "./composerTypes";

export type ResourceHubView = "home" | "commands" | "files" | "threads" | "mcp" | "harmony" | "longTask";
export type MentionInput = Omit<ComposerMention, "range">;

function normalize(value: string) {
  return value.trim().toLocaleLowerCase();
}

function joinPath(root: string, name: string) {
  const separator = root.includes("\\") ? "\\" : "/";
  return `${root.replace(/[\\/]$/, "")}${separator}${name.replace(/^[\\/]/, "")}`;
}

function draftPromptFromStorage(threadId: string | null) {
  try {
    const key = `hcode:composer:draft:${threadId ?? "new"}`;
    const draft = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<ComposerDraft> | null;
    if (!draft || typeof draft !== "object") return "";
    const mentions = Array.isArray(draft.mentions) ? draft.mentions : [];
    const references = mentions.flatMap((mention) => {
      if (!mention || typeof mention !== "object" || typeof mention.label !== "string") return [];
      if (mention.kind === "thread") {
        return [[
          `引用对话：${mention.label}`,
          mention.summary ? `摘要：${mention.summary}` : null,
        ].filter(Boolean).join("\n")];
      }
      if (mention.kind === "file") return [`引用文件：${mention.value}`];
      if (mention.kind === "mcp") return [`MCP：${mention.label}${mention.summary ? `\n${mention.summary}` : ""}`];
      if (mention.kind === "skill") return [`Skill：${mention.label}`];
      return [];
    });
    const attachments = Array.isArray(draft.attachments)
      ? draft.attachments
        .filter((attachment) => attachment && typeof attachment.path === "string")
        .map((attachment) => `附件：${attachment.path}`)
      : [];
    return [
      [...new Set([...references, ...attachments])].join("\n"),
      typeof draft.text === "string" ? draft.text.trim() : "",
    ].filter(Boolean).join("\n\n");
  } catch {
    return "";
  }
}

const ignoredDirectoryNames = new Set([
  ".git",
  ".gradle",
  ".hvigor",
  "node_modules",
  "target",
  "dist",
  "build",
  "coverage",
  ".cache",
]);

function HubHeader({ icon, onBack, subtitle, title }: {
  icon: ReactNode;
  onBack?: () => void;
  subtitle?: string;
  title: string;
}) {
  return <header className="composer-hub-header">
    {onBack
      ? <button aria-label="返回" onClick={onBack} type="button"><ArrowLeft size={14} /></button>
      : <span className="composer-hub-header-icon">{icon}</span>}
    <div><strong>{title}</strong>{subtitle ? <small>{subtitle}</small> : null}</div>
  </header>;
}

export function CommandSkillPicker({
  initialQuery = "",
  onCommand,
  onMention,
  runtime,
}: {
  initialQuery?: string;
  onCommand: (id: ComposerCommandId) => void;
  onMention: (mention: MentionInput) => void;
  runtime: AppServerRuntimeController;
}) {
  const [query, setQuery] = useState(initialQuery);
  useEffect(() => setQuery(initialQuery), [initialQuery]);
  const normalizedQuery = normalize(query.replace(/^\//, ""));
  const commands = BUILT_IN_COMMANDS.filter((command) => {
    if (!normalizedQuery) return true;
    return normalize(`${command.slash} ${command.label} ${command.description} ${(command.aliases ?? []).join(" ")}`)
      .includes(normalizedQuery);
  });
  const skills = (runtime.skills?.data ?? [])
    .flatMap((entry) => entry.skills)
    .filter((skill) => {
      if (!normalizedQuery) return true;
      return normalize(`${skill.name} ${skill.interface?.displayName ?? ""} ${skill.description ?? ""} ${skill.path}`)
        .includes(normalizedQuery);
    });
  const commandGroups = [...new Set(commands.map((command) => command.category))];

  return <div className="composer-command-picker">
    <label className="composer-hub-search">
      <Search size={13} />
      <input
        autoFocus
        onChange={(event) => setQuery(event.target.value)}
        placeholder="搜索系统命令、项目 Skills 或插件能力"
        value={query}
      />
    </label>
    <div className="composer-hub-scroll">
      {commandGroups.map((category) => <section className="composer-command-group" key={category}>
        <header>
          <span>{category}</span>
          <small>{commands.filter((command) => command.category === category).length}</small>
        </header>
        {commands
          .filter((command) => command.category === category)
          .map((command) => <button key={command.id} onClick={() => onCommand(command.id)} type="button">
            <span className="composer-command-icon"><Command size={14} /></span>
            <span><strong>{command.label}</strong><small>{command.description}</small></span>
            <kbd>{command.slash}</kbd>
          </button>)}
      </section>)}
      <section className="composer-command-group">
        <header><span>Skills</span><small>{skills.length}</small></header>
        {skills.map((skill) => <button
          key={`${skill.path}:${skill.name}`}
          onClick={() => onMention({
            kind: "skill",
            label: skill.interface?.displayName ?? skill.name,
            path: skill.path,
            sourceId: skill.name,
            value: `$${skill.name}`,
          })}
          type="button"
        >
          <span className="composer-command-icon is-skill"><Sparkles size={14} /></span>
          <span>
            <strong>{skill.interface?.displayName ?? skill.name}</strong>
            <small>{skill.description || skill.path}</small>
          </span>
          <kbd>Skill</kbd>
        </button>)}
        {!skills.length
          ? <p className="composer-hub-empty">没有匹配的 Skill。可在插件与 Skills 设置中安装或启用更多能力。</p>
          : null}
      </section>
    </div>
  </div>;
}

type DirectoryMap = Record<string, FsReadDirectoryEntry[]>;

export function WorkspaceFilePicker({
  initialQuery = "",
  onAttachFiles,
  onPickNativeFiles,
  runtime,
}: {
  initialQuery?: string;
  onAttachFiles: (paths: string[]) => void;
  onPickNativeFiles?: () => void;
  runtime: AppServerRuntimeController;
}) {
  const workspace = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [directories, setDirectories] = useState<DirectoryMap>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [searchResults, setSearchResults] = useState<Array<{ fileName: string; path: string; root: string }>>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => setQuery(initialQuery), [initialQuery]);
  useEffect(() => {
    setDirectories({});
    setExpanded(new Set());
    setSelected(new Set());
    if (workspace) void loadDirectory(workspace, true);
  }, [workspace]);

  useEffect(() => {
    if (!workspace || !query.trim()) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    const cancellationToken = crypto.randomUUID();
    const timer = window.setTimeout(() => {
      setSearching(true);
      void runtime.searchFiles({ cancellationToken, query: query.trim(), roots: [workspace] })
        .then((response) => setSearchResults(response.files.slice(0, 120).map((file) => ({
          fileName: file.file_name,
          path: file.path,
          root: file.root,
        }))))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 100);
    return () => window.clearTimeout(timer);
  }, [query, runtime.searchFiles, workspace]);

  async function loadDirectory(path: string, open = false) {
    if (directories[path] || loading.has(path)) {
      if (open) setExpanded((current) => new Set(current).add(path));
      return;
    }
    setLoading((current) => new Set(current).add(path));
    try {
      const response = await runtime.readFsDirectory({ path });
      const entries = [...response.entries]
        .filter((entry) => !entry.isDirectory || !ignoredDirectoryNames.has(entry.fileName))
        .sort((left, right) => Number(right.isDirectory) - Number(left.isDirectory) || left.fileName.localeCompare(right.fileName));
      setDirectories((current) => ({ ...current, [path]: entries }));
      if (open) setExpanded((current) => new Set(current).add(path));
    } catch {
      setDirectories((current) => ({ ...current, [path]: [] }));
    } finally {
      setLoading((current) => {
        const next = new Set(current);
        next.delete(path);
        return next;
      });
    }
  }

  function toggleSelected(path: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function toggleDirectory(path: string) {
    if (!directories[path]) void loadDirectory(path, true);
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function renderDirectory(path: string, depth: number): ReactNode {
    const entries = directories[path] ?? [];
    return entries.map((entry) => {
      const absolute = joinPath(path, entry.fileName);
      if (entry.isDirectory) {
        const isOpen = expanded.has(absolute);
        return <div className="composer-file-tree-node" key={absolute}>
          <button
            className="composer-file-tree-row is-directory"
            onClick={() => toggleDirectory(absolute)}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            type="button"
          >
            {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            {isOpen ? <FolderOpen size={14} /> : <Folder size={14} />}
            <span>{entry.fileName}</span>
            {loading.has(absolute) ? <LoaderCircle className="spin" size={12} /> : null}
          </button>
          {isOpen ? renderDirectory(absolute, depth + 1) : null}
        </div>;
      }
      const checked = selected.has(absolute);
      return <button
        aria-pressed={checked}
        className="composer-file-tree-row is-file"
        key={absolute}
        onClick={() => toggleSelected(absolute)}
        style={{ paddingLeft: `${29 + depth * 14}px` }}
        type="button"
      >
        <FileCode2 size={14} /><span>{entry.fileName}</span>{checked ? <Check size={13} /> : null}
      </button>;
    });
  }

  const hasQuery = Boolean(query.trim());
  return <div className="composer-file-picker">
    <div className="composer-hub-search-row">
      <label className="composer-hub-search">
        <Search size={13} />
        <input
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索当前项目文件，或展开目录树"
          value={query}
        />
      </label>
      {onPickNativeFiles
        ? <button aria-label="从电脑添加文件" onClick={onPickNativeFiles} title="从电脑添加工作区外文件" type="button"><Paperclip size={14} /></button>
        : null}
    </div>
    <div className="composer-file-picker-path"><FolderOpen size={12} /><span>{workspace || "未选择工作区"}</span></div>
    <div className="composer-hub-scroll composer-file-tree">
      {!workspace
        ? <p className="composer-hub-empty">请先打开项目，再引用项目文件。</p>
        : hasQuery
          ? <>
              {searching
                ? <p className="composer-hub-empty"><LoaderCircle className="spin" size={14} />正在搜索项目…</p>
                : searchResults.map((file) => {
                    const absolute = /^(?:[A-Za-z]:[\\/]|[/\\]{2}|\/)/.test(file.path)
                      ? file.path
                      : joinPath(file.root, file.path);
                    const checked = selected.has(absolute);
                    return <button
                      aria-pressed={checked}
                      className="composer-file-search-row"
                      key={`${file.root}:${file.path}`}
                      onClick={() => toggleSelected(absolute)}
                      type="button"
                    >
                      <FileCode2 size={14} />
                      <span><strong>{file.fileName}</strong><small>{file.path}</small></span>
                      {checked ? <Check size={13} /> : null}
                    </button>;
                  })}
              {!searching && !searchResults.length ? <p className="composer-hub-empty">没有匹配文件</p> : null}
            </>
          : <>{loading.has(workspace) && !directories[workspace]
              ? <p className="composer-hub-empty"><LoaderCircle className="spin" size={14} />正在读取工作区…</p>
              : renderDirectory(workspace, 0)}</>}
    </div>
    <footer className="composer-hub-footer">
      <span>{selected.size ? `已选择 ${selected.size} 个文件` : "支持多选；构建产物与依赖目录默认隐藏"}</span>
      <button className="primary" disabled={!selected.size} onClick={() => onAttachFiles([...selected])} type="button">引用所选文件</button>
    </footer>
  </div>;
}

export function ThreadReferencePicker({
  initialQuery = "",
  onMention,
  runtime,
}: {
  initialQuery?: string;
  onMention: (mention: MentionInput) => void;
  runtime: AppServerRuntimeController;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [threads, setThreads] = useState<Thread[]>(runtime.threadList?.data ?? []);
  const [loading, setLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  useEffect(() => setQuery(initialQuery), [initialQuery]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoading(true);
      void runtime.listThreads({ limit: 100, searchTerm: query.trim() || null })
        .then((response) => setThreads(response.data))
        .catch(() => setThreads(runtime.threadList?.data ?? []))
        .finally(() => setLoading(false));
    }, 100);
    return () => window.clearTimeout(timer);
  }, [query, runtime.listThreads, runtime.threadList?.data]);

  const currentPlan = runtime.selectedThread?.activePlan;
  const currentGoal = runtime.selectedThreadGoal;
  const filtered = threads.filter((thread) => thread.id !== runtime.selectedThreadId).slice(0, 100);

  async function selectThread(thread: Thread) {
    setResolvingId(thread.id);
    try {
      const response = await runtime.readConversationSummary({ conversationId: thread.id });
      const summary = response.summary;
      onMention({
        kind: "thread",
        label: thread.name || thread.preview || "未命名对话",
        sourceId: thread.id,
        summary: summary.preview || thread.preview,
        value: `#thread:${thread.id}`,
      });
    } catch {
      onMention({
        kind: "thread",
        label: thread.name || thread.preview || "未命名对话",
        sourceId: thread.id,
        summary: thread.preview,
        value: `#thread:${thread.id}`,
      });
    } finally {
      setResolvingId(null);
    }
  }

  return <div className="composer-thread-picker">
    <label className="composer-hub-search">
      <Search size={13} />
      <input autoFocus onChange={(event) => setQuery(event.target.value)} placeholder="搜索其他对话、任务或摘要" value={query} />
    </label>
    <div className="composer-hub-scroll">
      {currentPlan?.steps.length || currentGoal ? <section className="composer-thread-special">
        <header>当前任务</header>
        {currentPlan?.steps.length ? <button
          onClick={() => onMention({
            kind: "thread",
            label: "当前任务计划",
            sourceId: currentPlan.turnId,
            summary: currentPlan.steps.map((step) => `${step.status}: ${step.step}`).join("\n"),
            value: "#current-plan",
          })}
          type="button"
        >
          <Layers3 size={14} />
          <span><strong>当前任务计划</strong><small>{currentPlan.steps.length} 个步骤 · 引用状态摘要</small></span>
        </button> : null}
        {currentGoal ? <button
          onClick={() => onMention({
            kind: "thread",
            label: "当前持续目标",
            sourceId: currentGoal.threadId,
            summary: `${currentGoal.status}: ${currentGoal.objective}`,
            value: "#current-goal",
          })}
          type="button"
        >
          <Target size={14} />
          <span><strong>当前持续目标</strong><small>{currentGoal.objective}</small></span>
        </button> : null}
      </section> : null}
      <section className="composer-thread-list">
        <header><span>其他对话</span><small>{filtered.length}</small></header>
        {loading
          ? <p className="composer-hub-empty"><LoaderCircle className="spin" size={14} />正在读取对话…</p>
          : filtered.map((thread) => <button
              disabled={resolvingId === thread.id}
              key={thread.id}
              onClick={() => void selectThread(thread)}
              type="button"
            >
              <MessageSquareText size={14} />
              <span>
                <strong>{thread.name || thread.preview || "未命名对话"}</strong>
                <small>{thread.cwd} · {new Date(thread.updatedAt * 1000).toLocaleString()}</small>
              </span>
              {resolvingId === thread.id ? <LoaderCircle className="spin" size={13} /> : <Hash size={12} />}
            </button>)}
        {!loading && !filtered.length ? <p className="composer-hub-empty">没有可引用的其他对话</p> : null}
      </section>
    </div>
  </div>;
}

export function McpPicker({ onMention, runtime }: {
  onMention: (mention: MentionInput) => void;
  runtime: AppServerRuntimeController;
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const normalizedQuery = normalize(query);
  const servers = (runtime.mcpServers?.data ?? []).filter((server) => {
    if (!normalizedQuery) return true;
    const tools = Object.entries(server.tools ?? {}).flatMap(([name, tool]) => [name, tool.description ?? ""]);
    const resources = server.resources.flatMap((resource) => [resource.name, resource.title ?? "", resource.description ?? "", resource.uri]);
    return normalize([server.name, ...tools, ...resources].join(" ")).includes(normalizedQuery);
  });

  return <div className="composer-mcp-picker">
    <div className="composer-hub-search-row">
      <label className="composer-hub-search">
        <Search size={13} />
        <input autoFocus onChange={(event) => setQuery(event.target.value)} placeholder="搜索 MCP Server、Tool 或 Resource" value={query} />
      </label>
      <button aria-label="刷新 MCP" onClick={() => void runtime.reloadMcpServers()} type="button"><RefreshCcw size={13} /></button>
    </div>
    <div className="composer-hub-scroll">
      {servers.map((server) => {
        const open = expanded.has(server.name) || Boolean(normalizedQuery);
        const tools = Object.entries(server.tools ?? {}).filter(([name, tool]) => !normalizedQuery || normalize(`${name} ${tool.description ?? ""}`).includes(normalizedQuery));
        const resources = server.resources.filter((resource) => !normalizedQuery || normalize(`${resource.name} ${resource.title ?? ""} ${resource.description ?? ""} ${resource.uri}`).includes(normalizedQuery));
        return <section className="composer-mcp-server" key={server.name}>
          <button
            className="composer-mcp-server-heading"
            onClick={() => setExpanded((current) => {
              const next = new Set(current);
              if (next.has(server.name)) next.delete(server.name);
              else next.add(server.name);
              return next;
            })}
            type="button"
          >
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <Server size={14} />
            <span>
              <strong>{server.name}</strong>
              <small>{Object.keys(server.tools ?? {}).length} tools · {server.resources.length} resources · {server.authStatus}</small>
            </span>
          </button>
          {open ? <div className="composer-mcp-items">
            <button
              onClick={() => onMention({
                kind: "mcp",
                label: server.name,
                sourceId: server.name,
                value: `@mcp:${server.name}`,
              })}
              type="button"
            >
              <Bot size={13} />
              <span><strong>引用整个 Server</strong><small>允许 Agent 使用该服务器公开的能力</small></span>
            </button>
            {tools.map(([name, tool]) => <button
              key={name}
              onClick={() => onMention({
                kind: "mcp",
                label: `${server.name} / ${name}`,
                sourceId: `${server.name}:${name}`,
                summary: tool.description ?? undefined,
                value: `@mcp:${server.name}/${name}`,
              })}
              type="button"
            >
              <Wrench size={13} />
              <span><strong>{name}</strong><small>{tool.description || "MCP Tool"}</small></span>
            </button>)}
            {resources.map((resource) => <button
              key={resource.uri}
              onClick={() => onMention({
                kind: "mcp",
                label: resource.title || resource.name || resource.uri,
                sourceId: resource.uri,
                summary: resource.description ?? undefined,
                value: `@mcp-resource:${resource.uri}`,
              })}
              type="button"
            >
              <Box size={13} />
              <span>
                <strong>{resource.title || resource.name || resource.uri}</strong>
                <small>{resource.description || resource.uri}</small>
              </span>
            </button>)}
          </div> : null}
        </section>;
      })}
      {!servers.length ? <p className="composer-hub-empty">没有已连接或匹配的 MCP Server</p> : null}
    </div>
  </div>;
}

export function HarmonyPanel({ onRun }: {
  onRun: (request: HcodeLifecycleRequest) => Promise<void>;
}) {
  const [abilityName, setAbilityName] = useState("EntryAbility");
  const [buildTask, setBuildTask] = useState("assembleHap");
  const [bundleName, setBundleName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [packagePath, setPackagePath] = useState("");
  const [running, setRunning] = useState(false);

  async function run(request: HcodeLifecycleRequest) {
    setError(null);
    setRunning(true);
    try { await onRun(request); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "无法启动 HarmonyOS 生命周期操作"); }
    finally { setRunning(false); }
  }

  return <div className="composer-harmony-panel composer-hub-scroll">
    <div className="harmony-quick-actions">
      <button disabled={running} onClick={() => void run({ mode: "analyze" })} type="button"><Sparkles size={16} /><span><strong>分析工程</strong><small>结构、模块、页面和风险</small></span></button>
      <button disabled={running} onClick={() => void run({ mode: "build" })} type="button"><Hammer size={16} /><span><strong>安装依赖并构建</strong><small>ohpm install → hvigor assembleHap</small></span></button>
      <button disabled={running} onClick={() => void run({ mode: "diagnose" })} type="button"><TerminalSquare size={16} /><span><strong>构建并诊断</strong><small>解析 ArkTS、ArkUI 与 Hvigor 错误</small></span></button>
      <button disabled={running} onClick={() => void run({ mode: "device" })} type="button"><Bot size={16} /><span><strong>设备与日志</strong><small>hdc targets → hilog</small></span></button>
    </div>
    <details className="harmony-deploy-form">
      <summary>运行自定义 Hvigor 任务</summary>
      <label>Hvigor task<input onChange={(event) => setBuildTask(event.target.value)} value={buildTask} /></label>
      <button disabled={running || !buildTask.trim()} onClick={() => void run({ buildTask: buildTask.trim(), mode: "diagnose" })} type="button">执行并诊断</button>
    </details>
    <details className="harmony-deploy-form">
      <summary>安装并启动真实设备应用</summary>
      <label>HAP 路径<input onChange={(event) => setPackagePath(event.target.value)} value={packagePath} /></label>
      <label>Bundle name<input onChange={(event) => setBundleName(event.target.value)} value={bundleName} /></label>
      <label>Ability name<input onChange={(event) => setAbilityName(event.target.value)} value={abilityName} /></label>
      <button
        disabled={running || !packagePath.trim() || !bundleName.trim() || !abilityName.trim()}
        onClick={() => void run({
          abilityName: abilityName.trim(),
          bundleName: bundleName.trim(),
          mode: "deploy",
          packagePath: packagePath.trim(),
        })}
        type="button"
      >安装、启动并读取 hilog</button>
    </details>
    {error ? <p className="composer-panel-error">{error}</p> : null}
  </div>;
}

export function LongTaskPanel({ initialPrompt, onStarted, runtime }: {
  initialPrompt: string;
  onStarted: (threadId: string) => void;
  runtime: AppServerRuntimeController;
}) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState(initialPrompt);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const cwd = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  useEffect(() => setPrompt(initialPrompt), [initialPrompt]);

  async function start() {
    if (!cwd || !prompt.trim()) return;
    setRunning(true);
    setStatus("正在创建后台任务…");
    try {
      const response = await runtime.runAutomation({
        cwd,
        prompt: prompt.trim(),
        title: title.trim() || prompt.trim().slice(0, 48),
      });
      setStatus(`长任务已创建：${response.threadId}`);
      onStarted(response.threadId);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "创建长任务失败");
    } finally {
      setRunning(false);
    }
  }

  return <div className="composer-long-task-panel">
    <div className="composer-long-task-intro">
      <Clock3 size={16} />
      <div><strong>创建后台长任务</strong><small>已自动带入当前输入、附件和引用摘要；任务可在“已安排”中恢复。</small></div>
    </div>
    <label><span>任务标题</span><input onChange={(event) => setTitle(event.target.value)} placeholder="自动生成或手动填写" value={title} /></label>
    <label><span>任务要求</span><textarea onChange={(event) => setPrompt(event.target.value)} placeholder="描述需要后台持续执行的任务" rows={7} value={prompt} /></label>
    <div className="composer-long-task-meta"><span>工作区</span><code>{cwd || "未选择"}</code></div>
    <button className="primary" disabled={running || !cwd || !prompt.trim()} onClick={() => void start()} type="button">
      {running ? <LoaderCircle className="spin" size={14} /> : <Play size={14} />}启动长任务
    </button>
    {status ? <p className="composer-long-task-status">{status}</p> : null}
  </div>;
}

export function ComposerResourceHub({
  initialView,
  onAttachFiles,
  onClose,
  onCommand,
  onMention,
  onPickNativeFiles,
  onRunLifecycle,
  onStartedLongTask,
  runtime,
}: {
  initialView: ResourceHubView;
  onAttachFiles: (paths: string[]) => void;
  onClose: () => void;
  onCommand: (id: ComposerCommandId) => void;
  onMention: (mention: MentionInput) => void;
  onPickNativeFiles: () => void;
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<void>;
  onStartedLongTask: (threadId: string) => void;
  runtime: AppServerRuntimeController;
}) {
  const [view, setView] = useState<ResourceHubView>(initialView);
  useEffect(() => setView(initialView), [initialView]);
  const initialLongTaskPrompt = useMemo(
    () => draftPromptFromStorage(runtime.selectedThreadId),
    [runtime.selectedThreadId, view],
  );
  const title = view === "commands"
    ? "命令与 Skills"
    : view === "files"
      ? "引用项目文件"
      : view === "threads"
        ? "引用其他对话"
        : view === "mcp"
          ? "MCP 能力"
          : view === "harmony"
            ? "Harmony 工具"
            : view === "longTask"
              ? "后台长任务"
              : "添加内容与能力";
  const icon = view === "commands"
    ? <Command size={14} />
    : view === "files"
      ? <Files size={14} />
      : view === "threads"
        ? <Hash size={14} />
        : view === "mcp"
          ? <Server size={14} />
          : view === "harmony"
            ? <Sparkles size={14} />
            : view === "longTask"
              ? <Clock3 size={14} />
              : <FilePlus2 size={14} />;

  return <div className={`composer-resource-hub is-${view}`}>
    <HubHeader
      icon={icon}
      onBack={view === "home" ? undefined : () => setView("home")}
      subtitle={view === "home" ? "输入 /、@ 或 # 也可快速打开对应列表" : undefined}
      title={title}
    />
    {view === "home" ? <div className="composer-hub-home">
      <section>
        <header>添加与引用</header>
        <button onClick={onPickNativeFiles} type="button"><ImagePlus size={15} /><span><strong>添加文件</strong><small>上传图片、附件或工作区外文件</small></span></button>
        <button onClick={() => setView("files")} type="button"><Files size={15} /><span><strong>@ 引用项目文件</strong><small>树形浏览、搜索并多选当前工作区文件</small></span><kbd>@</kbd></button>
        <button onClick={() => setView("threads")} type="button"><Hash size={15} /><span><strong># 引用其他对话</strong><small>引用对话摘要、当前计划或目标</small></span><kbd>#</kbd></button>
      </section>
      <section>
        <header>命令与能力</header>
        <button onClick={() => setView("commands")} type="button"><Command size={15} /><span><strong>/ 命令与 Skills</strong><small>系统命令、项目 Skills、插件与上下文操作</small></span><kbd>/</kbd></button>
        <button onClick={() => setView("mcp")} type="button"><Server size={15} /><span><strong>MCP</strong><small>Server、Tools、Resources 与授权状态</small></span></button>
        <button onClick={() => setView("harmony")} type="button"><Sparkles size={15} /><span><strong>Harmony 工具</strong><small>沿用真实 HarmonyOS 生命周期能力</small></span></button>
      </section>
      <section>
        <header>持续任务</header>
        <button onClick={() => setView("longTask")} type="button"><Clock3 size={15} /><span><strong>创建长任务</strong><small>自动带入当前需求并在后台持续执行</small></span></button>
        <button onClick={() => { window.dispatchEvent(new CustomEvent("hcode:navigate", { detail: "memory" })); onClose(); }} type="button"><MemoryStick size={15} /><span><strong>Memory</strong><small>引用和管理持久记忆</small></span></button>
        <button onClick={() => { window.dispatchEvent(new Event("hcode:openSettings")); onClose(); }} type="button"><Settings2 size={15} /><span><strong>更多设置</strong><small>模型、Provider、执行模式和集成</small></span></button>
      </section>
    </div> : null}
    {view === "commands" ? <CommandSkillPicker onCommand={onCommand} onMention={onMention} runtime={runtime} /> : null}
    {view === "files" ? <WorkspaceFilePicker onAttachFiles={onAttachFiles} onPickNativeFiles={onPickNativeFiles} runtime={runtime} /> : null}
    {view === "threads" ? <ThreadReferencePicker onMention={onMention} runtime={runtime} /> : null}
    {view === "mcp" ? <McpPicker onMention={onMention} runtime={runtime} /> : null}
    {view === "harmony" ? <HarmonyPanel onRun={onRunLifecycle} /> : null}
    {view === "longTask" ? <LongTaskPanel initialPrompt={initialLongTaskPrompt} onStarted={onStartedLongTask} runtime={runtime} /> : null}
  </div>;
}
