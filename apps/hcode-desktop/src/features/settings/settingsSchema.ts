import type { SettingsPageId } from "./settingsTypes";

export type SettingsScope = "user" | "workspace" | "local" | "managed";
export type SettingsValueSource = "default" | SettingsScope;
export type SettingsRestartRequirement = "none" | "renderer" | "runtime" | "application";

export type SettingsFieldDefinition = {
  id: string;
  pageId: SettingsPageId;
  label: string;
  description: string;
  keywords?: string[];
  configKeys?: string[];
  scopes: SettingsScope[];
  defaultScope: SettingsScope;
  advanced?: boolean;
  restart?: SettingsRestartRequirement;
};

export type EffectiveSettingValue<T> = {
  value: T;
  source: SettingsValueSource;
  locked: boolean;
};

export type SettingValueLayer<T> = {
  value: T;
};

export const SETTINGS_SCOPE_LABELS: Record<SettingsScope, string> = {
  user: "用户全局",
  workspace: "当前项目",
  local: "本机项目",
  managed: "企业托管",
};

export const SETTINGS_RESTART_LABELS: Record<Exclude<SettingsRestartRequirement, "none">, string> = {
  renderer: "需要重新加载界面",
  runtime: "需要重启 Runtime",
  application: "需要重启 HCode",
};

const user = ["user"] satisfies SettingsScope[];
const userWorkspace = ["user", "workspace"] satisfies SettingsScope[];
const userWorkspaceLocal = ["user", "workspace", "local"] satisfies SettingsScope[];
const projectManaged = ["workspace", "managed"] satisfies SettingsScope[];

function field(
  pageId: SettingsPageId,
  id: string,
  label: string,
  description: string,
  options: Partial<Omit<SettingsFieldDefinition, "id" | "pageId" | "label" | "description">> = {},
): SettingsFieldDefinition {
  const scopes = options.scopes ?? user;
  return {
    id: `${pageId}.${id}`,
    pageId,
    label,
    description,
    keywords: options.keywords ?? [],
    configKeys: options.configKeys ?? [],
    scopes,
    defaultScope: options.defaultScope ?? scopes[0] ?? "user",
    advanced: options.advanced ?? false,
    restart: options.restart ?? "none",
  };
}

export const settingsFieldDefinitions: SettingsFieldDefinition[] = [
  field("general", "language", "界面语言", "选择 HCode 的界面语言或跟随操作系统。", { keywords: ["中文", "English", "locale"], configKeys: ["general.language"] }),
  field("general", "defaultWorkspace", "默认工作区", "设置新窗口和新任务默认打开的项目目录。", { keywords: ["目录", "项目", "workspace"], configKeys: ["general.defaultWorkspace"] }),
  field("general", "defaultShell", "默认 Shell", "选择任务和终端默认使用的命令解释器。", { keywords: ["终端", "PowerShell", "bash", "cmd"], configKeys: ["general.defaultShell"] }),
  field("general", "openLastWorkspace", "恢复最近工作区", "启动 HCode 时恢复上次打开的工作区。", { keywords: ["启动", "恢复"], configKeys: ["general.openLastWorkspace"] }),
  field("general", "launchAtLogin", "登录后启动 HCode", "登录操作系统后自动启动桌面客户端。", { keywords: ["开机启动", "自启动"], configKeys: ["general.launchAtLogin"], restart: "application" }),
  field("general", "executionDefaults", "默认执行模式", "设置新任务默认使用的审批、文件访问和网络策略。", { keywords: ["审批", "沙箱", "权限", "自动执行"], configKeys: ["approval_policy", "sandbox_mode", "web_search"] }),

  field("appearance", "theme", "明暗主题", "选择浅色、深色或跟随系统。", { keywords: ["暗色", "夜间", "light", "dark"], configKeys: ["appearance.theme"] }),
  field("appearance", "themeStyle", "视觉风格", "切换 HCode 的色彩、表面层级和强调色。", { keywords: ["Graphite", "Aurora", "Slate", "Carbon", "Amber"], configKeys: ["appearance.themeStyle"] }),
  field("appearance", "fontFamily", "界面字体", "设置导航、按钮和正文使用的字体。", { keywords: ["字体", "font"], configKeys: ["appearance.fontFamily"] }),
  field("appearance", "monoFontFamily", "等宽字体", "设置代码、终端和配置编辑器使用的字体。", { keywords: ["代码字体", "monospace"], configKeys: ["appearance.monoFontFamily"] }),
  field("appearance", "density", "界面密度", "选择舒适或紧凑的信息密度。", { keywords: ["紧凑", "间距"], configKeys: ["appearance.density"] }),
  field("appearance", "conversationWidth", "对话宽度", "控制对话时间线和输入区的最大宽度。", { keywords: ["布局", "宽屏"], configKeys: ["appearance.conversationWidth"] }),
  field("appearance", "fontSize", "文字大小", "调整 HCode 的基础文字尺寸。", { keywords: ["字号", "缩放"], configKeys: ["appearance.fontSize"] }),
  field("appearance", "zoom", "界面缩放", "缩放整个桌面客户端界面。", { keywords: ["DPI", "放大", "缩小"], configKeys: ["appearance.zoom"] }),
  field("appearance", "statusBar", "状态栏", "控制底部状态栏及其持续显示的运行信息。", { keywords: ["Runtime", "Provider", "workspace", "usage"], configKeys: ["appearance.showStatusBar", "appearance.statusBarItems"] }),

  field("keyboard", "bindings", "快捷键绑定", "录制和修改 HCode 的全局、任务、导航与视图快捷键。", { keywords: ["按键", "keybinding", "hotkey"], configKeys: ["keyboard.bindings"] }),
  field("keyboard", "conflicts", "快捷键冲突", "检查多个命令是否使用了相同的快捷键。", { keywords: ["冲突", "重复"] }),
  field("keyboard", "restore", "恢复默认快捷键", "移除自定义绑定并恢复平台默认快捷键。", { keywords: ["重置", "默认"] }),

  field("notifications", "channels", "通知渠道", "控制 HCode 是否发送原生系统通知。", { keywords: ["系统通知", "桌面通知", "Notification"], scopes: userLocalScopes() }),
  field("notifications", "events", "通知事件", "选择任务完成、失败、审批、目标、长任务、集成和更新事件。", { keywords: ["任务完成", "失败", "审批", "目标", "更新"], scopes: userLocalScopes() }),
  field("notifications", "quietHours", "勿扰时间", "在指定时间段内暂停系统通知。", { keywords: ["Do Not Disturb", "安静时间", "夜间"], scopes: userLocalScopes() }),
  field("notifications", "foreground", "前台通知", "控制 HCode 位于前台时是否仍发送系统通知。", { keywords: ["聚焦", "前台", "窗口"], scopes: userLocalScopes() }),
  field("notifications", "test", "测试通知", "发送原生系统通知，验证当前平台与通知权限。", { keywords: ["测试", "提醒", "原生通知"], scopes: userLocalScopes() }),

  field("models", "providers", "服务商", "添加、选择、验证和管理模型服务商。", { keywords: ["Provider", "DeepSeek", "OpenAI", "Anthropic"], configKeys: ["model_provider"], scopes: userWorkspace }),
  field("models", "defaultModel", "默认执行模型", "选择普通任务默认使用的模型。", { keywords: ["模型", "model"], configKeys: ["model"], scopes: userWorkspace }),
  field("models", "planningModel", "规划模型", "选择计划生成和代码审查使用的模型。", { keywords: ["计划", "review model"], configKeys: ["review_model"], scopes: userWorkspace }),
  field("models", "subagentModel", "子代理模型", "设置子代理任务默认使用的模型和推理强度。", { keywords: ["subagent", "子任务"], scopes: userWorkspace, advanced: true }),
  field("models", "reasoning", "默认推理强度", "设置模型默认 reasoning effort。", { keywords: ["reasoning", "思考", "推理"], configKeys: ["model_reasoning_effort"], scopes: userWorkspace }),
  field("models", "apiKey", "Provider API Key", "将服务商密钥保存到本机加密 Secret 存储。", { keywords: ["密钥", "Token", "Secret"], configKeys: ["secret_ref"], scopes: user }),
  field("models", "modelList", "模型列表", "读取服务商模型并控制可见、默认和能力信息。", { keywords: ["刷新模型", "上下文", "vision", "tool calling"], scopes: userWorkspace }),
  field("models", "routing", "任务模型路由", "按规划、实现、审查、文档和 UI 等任务选择模型。", { keywords: ["fallback", "路由", "推荐"], scopes: userWorkspace, advanced: true }),
  field("models", "providerConfig", "Provider 高级配置", "编辑和校验 providers.toml 原始配置。", { keywords: ["TOML", "Base URL", "headers", "body"], configKeys: ["providers.toml"], scopes: user, advanced: true, restart: "runtime" }),

  field("permissions", "executionMode", "默认执行模式", "统一选择只读、询问、自动执行或完全访问。", { keywords: ["审批", "自动批准", "sandbox"], configKeys: ["approval_policy", "sandbox_mode"], scopes: userWorkspace }),
  field("permissions", "writableRoots", "额外可写目录", "授权 workspace-write 任务访问额外目录。", { keywords: ["目录权限", "路径"], configKeys: ["sandbox_workspace_write.writable_roots"], scopes: userWorkspaceLocal, advanced: true }),
  field("permissions", "network", "网络访问", "控制任务、工具和 workspace-write Sandbox 是否可以联网。", { keywords: ["Web Search", "域名", "代理"], configKeys: ["sandbox_workspace_write.network_access", "web_search"], scopes: userWorkspace }),
  field("permissions", "approvalHistory", "审批记录", "查看任务申请的权限、用户决定和授权作用域。", { keywords: ["审计", "授权", "撤销"] }),

  field("mcp", "servers", "MCP Server", "添加、编辑、启用和删除 MCP Server。", { keywords: ["Model Context Protocol", "服务器"], configKeys: ["mcp_servers"], scopes: userWorkspace }),
  field("mcp", "transport", "MCP Transport", "配置 stdio、HTTP 或 SSE 连接。", { keywords: ["stdio", "HTTP", "SSE"], scopes: userWorkspace }),
  field("mcp", "authentication", "MCP 认证", "配置 OAuth、Bearer Token 环境变量和登录状态。", { keywords: ["OAuth", "Token", "登录"], scopes: userWorkspace }),
  field("mcp", "capabilities", "Tools 与 Resources", "查看 Server 暴露的工具、资源和模板。", { keywords: ["tools", "resources", "prompts"], scopes: userWorkspace }),
  field("mcp", "runtime", "MCP 运行状态", "查看连接状态、错误和重载结果。", { keywords: ["连接失败", "重试", "日志"] }),

  field("plugins", "marketplaces", "插件市场源", "添加、移除和升级插件 Marketplace。", { keywords: ["Marketplace", "插件源"], scopes: user }),
  field("plugins", "installed", "已安装插件", "启用、停用、升级和卸载插件。", { keywords: ["扩展", "extension"], scopes: userWorkspace }),
  field("plugins", "permissions", "插件权限", "查看插件注册的 Skills、Hooks、MCP 和所需权限。", { keywords: ["权限审查", "依赖"], scopes: userWorkspace, advanced: true }),

  field("bots", "gateway", "Bot Gateway", "启用、停用和校验机器人网关。", { keywords: ["机器人", "网关"], configKeys: ["bots.enabled"], scopes: user }),
  field("bots", "platform", "平台连接", "配置飞书、微信和 QQ 机器人连接。", { keywords: ["Lark", "Feishu", "WeChat", "QQ"], scopes: user }),
  field("bots", "token", "平台 Token", "将平台 Token 写入本机加密 Secret。", { keywords: ["Secret", "密钥"], scopes: user }),
  field("bots", "pairing", "Pairing", "控制新用户或群组是否需要配对确认。", { keywords: ["配对", "验证"], configKeys: ["pairing_required"], scopes: user }),
  field("bots", "access", "机器人访问控制", "设置允许用户、群组、审批者和管理员。", { keywords: ["白名单", "管理员", "approver"], configKeys: ["access_control"], scopes: user }),

  field("hooks", "scope", "Hook 作用域", "查看项目 Hook 和企业托管 Hook。", { keywords: ["项目", "全局", "managed"], scopes: projectManaged, defaultScope: "workspace" }),
  field("hooks", "event", "Hook 事件", "选择工具、权限、上下文、会话或子代理事件。", { keywords: ["preToolUse", "postToolUse", "sessionStart"], scopes: projectManaged, defaultScope: "workspace" }),
  field("hooks", "matcher", "Hook Matcher", "限制 Hook 匹配的工具或事件范围。", { keywords: ["匹配", "pattern"], scopes: projectManaged, defaultScope: "workspace", advanced: true }),
  field("hooks", "script", "Hook 脚本", "选择当前工作区内允许执行的 Hook 脚本。", { keywords: ["js", "mjs", "ps1", "sh"], scopes: projectManaged, defaultScope: "workspace" }),
  field("hooks", "timeout", "Hook 超时", "设置 Hook 命令的最大执行时间。", { keywords: ["秒", "timeout"], scopes: projectManaged, defaultScope: "workspace", advanced: true }),

  field("harmony", "workspace", "Harmony 工作区", "选择需要检测和分析的 Harmony 项目。", { keywords: ["HarmonyOS", "OpenHarmony", "项目"], scopes: userWorkspace }),
  field("harmony", "toolchain", "Harmony 工具链", "检测 DevEco、hvigor、ohpm、hdc 和 hilog。", { keywords: ["SDK", "DevEco", "hvigor", "ohpm", "hdc", "hilog"], scopes: userWorkspaceLocal }),
  field("harmony", "projectAnalysis", "项目分析", "识别模块、页面、组件、API 和资源目录。", { keywords: ["诊断", "分析"], scopes: userWorkspace }),

  field("openharmonyDocs", "source", "文档来源", "管理 OpenHarmony 文档仓库、分支和本地目录。", { keywords: ["Git", "仓库", "版本"], scopes: userWorkspace }),
  field("openharmonyDocs", "index", "文档索引", "查看索引状态、文档数量、提交和更新时间。", { keywords: ["索引", "commit", "离线"], scopes: userWorkspace }),
  field("openharmonyDocs", "search", "文档搜索测试", "验证 Agent 文档检索的结果和引用内容。", { keywords: ["检索", "citation"], scopes: userWorkspace }),

  field("skills", "enabled", "Skill 启用状态", "控制项目、用户、内置和插件 Skill 是否可用。", { keywords: ["技能", "禁用"], scopes: userWorkspace }),
  field("skills", "roots", "Skill 根目录", "管理用户额外 Skill 根目录。", { keywords: ["Extra roots", "目录"], scopes: user, advanced: true }),
  field("skills", "details", "Skill 详情与权限", "查看来源、Scope、触发方式、依赖和权限。", { keywords: ["Slash Command", "工具", "MCP"], scopes: userWorkspace }),
  field("skills", "errors", "Skill 加载错误", "查看无法加载的 Skill 路径和原因。", { keywords: ["失败", "SKILL.md"] }),

  field("data", "exportAll", "导出全部数据", "导出设置、任务、配置引用和工作区 Memory。", { keywords: ["备份", "JSON", "ZIP"], scopes: user }),
  field("data", "exportConversation", "导出当前任务", "导出当前 Thread、Turns 和运行状态。", { keywords: ["对话", "会话"], scopes: userWorkspace }),
  field("data", "exportConfiguration", "导出配置", "导出桌面设置、Runtime、Provider、Bot 和 Secret 引用。", { keywords: ["配置备份"], scopes: user }),
  field("data", "exportMemory", "导出 Memory", "导出当前工作区显式记忆并进行脱敏。", { keywords: ["记忆", "memory"], scopes: userWorkspace }),
  field("data", "cache", "缓存清理", "清理网络缓存、Service Worker 和 Renderer 本地存储。", { keywords: ["占用", "深度清理"], scopes: userLocalScopes(), advanced: true }),

  field("telemetry", "enabled", "聚合遥测", "控制 HCode 是否发送聚合质量数据。", { keywords: ["隐私", "analytics"], configKeys: ["analytics.enabled"] }),
  field("telemetry", "errors", "错误报告", "允许发送脱敏错误类别和崩溃计数。", { keywords: ["崩溃", "crash"] }),
  field("telemetry", "performance", "性能数据", "允许发送启动、连接和工具调用耗时区间。", { keywords: ["延迟", "性能"] }),
  field("telemetry", "usage", "功能用量", "允许发送功能次数、Token 聚合和缓存命中率。", { keywords: ["Token", "使用统计"] }),

  field("updates", "channel", "更新通道", "选择 Stable、Beta 或 Canary。", { keywords: ["稳定版", "测试版"], configKeys: ["updates.channel"] }),
  field("updates", "autoCheck", "自动检查更新", "启动后自动检查新版本。", { keywords: ["升级", "检查"], configKeys: ["updates.autoCheck"] }),
  field("updates", "autoDownload", "自动下载更新", "发现新版本后自动下载并校验。", { keywords: ["后台下载", "SHA-512"], configKeys: ["updates.autoDownload"] }),
  field("updates", "manifest", "高级更新源", "配置 HTTPS 更新清单地址。", { keywords: ["manifest URL", "镜像"], configKeys: ["updates.manifestUrl"], advanced: true }),

  field("licenses", "product", "HCode 许可证", "查看产品授权、有效期和激活状态。", { keywords: ["License", "授权"] }),
  field("licenses", "thirdParty", "第三方开源组件", "查看第三方组件、许可证和分发声明。", { keywords: ["Apache", "MIT", "GPL", "Notices"] }),

  field("version", "components", "组件版本", "查看 Desktop、App-server、Runtime、Electron 和 Node.js 版本。", { keywords: ["版本号", "build"] }),
  field("version", "runtime", "Runtime 控制", "检查、重启 Runtime 并查看连接状态。", { keywords: ["app-server", "重启", "诊断"], restart: "runtime" }),
  field("version", "supportBundle", "支持包", "导出版本、日志和诊断信息。", { keywords: ["日志", "诊断包"], advanced: true }),
];

function userLocalScopes(): SettingsScope[] {
  return ["user", "local"];
}

export function settingsFieldsForPage(pageId: SettingsPageId): SettingsFieldDefinition[] {
  return settingsFieldDefinitions.filter((definition) => definition.pageId === pageId);
}

export function supportedScopesForPage(pageId: SettingsPageId): SettingsScope[] {
  const scopes = new Set(settingsFieldsForPage(pageId).flatMap((definition) => definition.scopes));
  return (["user", "workspace", "local", "managed"] as const).filter((scope) => scopes.has(scope));
}

export function defaultScopeForPage(pageId: SettingsPageId): SettingsScope {
  return settingsFieldsForPage(pageId)[0]?.defaultScope ?? "user";
}

export function searchSettingsFields(query: string, includeAdvanced = false): Array<SettingsFieldDefinition & { score: number }> {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return settingsFieldDefinitions
    .filter((definition) => includeAdvanced || !definition.advanced)
    .map((definition) => ({ ...definition, score: scoreSetting(definition, tokens) }))
    .filter((definition) => definition.score > 0)
    .sort((left, right) => right.score - left.score || left.label.localeCompare(right.label, "zh-CN"));
}

function scoreSetting(definition: SettingsFieldDefinition, tokens: string[]): number {
  const label = normalize(definition.label);
  const description = normalize(definition.description);
  const keywords = normalize(definition.keywords?.join(" ") ?? "");
  const configKeys = normalize(definition.configKeys?.join(" ") ?? "");
  const haystack = `${label} ${description} ${keywords} ${configKeys}`;
  if (!tokens.every((token) => haystack.includes(token))) return 0;
  return tokens.reduce((score, token) => {
    if (label === token) return score + 100;
    if (label.startsWith(token)) return score + 60;
    if (label.includes(token)) return score + 40;
    if (keywords.includes(token)) return score + 20;
    if (configKeys.includes(token)) return score + 16;
    return score + 8;
  }, 0);
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase("zh-CN");
}

export function resolveEffectiveSettingValue<T>({
  defaultValue,
  user: userLayer,
  workspace,
  local,
  managed,
}: {
  defaultValue: T;
  user?: SettingValueLayer<T>;
  workspace?: SettingValueLayer<T>;
  local?: SettingValueLayer<T>;
  managed?: SettingValueLayer<T>;
}): EffectiveSettingValue<T> {
  if (managed) return { value: managed.value, source: "managed", locked: true };
  if (local) return { value: local.value, source: "local", locked: false };
  if (workspace) return { value: workspace.value, source: "workspace", locked: false };
  if (userLayer) return { value: userLayer.value, source: "user", locked: false };
  return { value: defaultValue, source: "default", locked: false };
}
