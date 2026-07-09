import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { desktopPackageLabel, rendererModeLabel } from "../../hcode/desktopRuntimeLabels";

export const defaultDocsIndex = "knowledge/openharmony-docs-index.json";

export type ToolDetectResponse = Awaited<ReturnType<AppServerRuntimeController["detectHcodeTools"]>>;
export type DiagnosticsSummaryResponse = Awaited<ReturnType<AppServerRuntimeController["summarizeDiagnostics"]>>;
export type DocsSearchResponse = Awaited<ReturnType<AppServerRuntimeController["searchDocs"]>>;
export type ProjectAnalyzeResponse = Awaited<ReturnType<AppServerRuntimeController["analyzeProject"]>>;
export type MigrationPlanResponse = Awaited<ReturnType<AppServerRuntimeController["planMigration"]>>;
export type MigrationGenerateResponse = Awaited<ReturnType<AppServerRuntimeController["generateMigration"]>>;
type RuntimeConfig = NonNullable<AppServerRuntimeController["config"]>["config"];

export function formatNumber(value: number | bigint | null | undefined) {
  if (value === null || value === undefined) return "--";
  if (typeof value === "bigint") return value.toLocaleString("zh-CN");
  return new Intl.NumberFormat("zh-CN").format(value);
}

export function selectWorkspacePath(runtime: AppServerRuntimeController) {
  return runtime.selectedThread?.cwd
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? runtime.connection.codexHome
    ?? "D:/Hcode";
}

export function desktopRuntimeMode(runtime: AppServerRuntimeController) {
  const desktopRuntime = runtime.connection.desktopRuntime;
  if (!desktopRuntime) return "未检测到";
  return `${rendererModeLabel(desktopRuntime)} · ${desktopPackageLabel(desktopRuntime)}`;
}

export function configValue(config: RuntimeConfig | null | undefined, key: string) {
  const value = config?.[key];
  if (value === null || value === undefined) return "未返回";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value).slice(0, 320);
}

export function sourceLabel(source: unknown) {
  if (typeof source === "string") return source;
  if (!source || typeof source !== "object") return "unknown";
  const typed = source as { type?: string; name?: string; id?: string; file?: string; domain?: string; key?: string; profile?: string | null };
  if (!typed.type) return JSON.stringify(source);
  if (typed.type === "enterpriseManaged") return `${typed.type}:${typed.name ?? typed.id ?? "managed"}`;
  if (typed.type === "mdm") return `${typed.type}:${typed.domain ?? "domain"}/${typed.key ?? "key"}`;
  if (typed.file) return `${typed.type}:${typed.file}`;
  if (typed.profile) return `${typed.type}:${typed.profile}`;
  return typed.type;
}

export function configOrigin(runtime: AppServerRuntimeController, key: string) {
  const origin = runtime.config?.origins[key];
  if (!origin) return "origin 未返回";
  return `${sourceLabel(origin.name)} · ${origin.version}`;
}

export function formatDateSeconds(value: number | null | undefined) {
  if (!value) return "--";
  return new Date(value * 1000).toLocaleString("zh-CN");
}
