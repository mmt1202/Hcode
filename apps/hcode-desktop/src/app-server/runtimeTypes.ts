import type { ConfigReadResponse } from "../generated/app-server/v2/ConfigReadResponse";
import type { HcodeBotConfigReadResponse } from "../generated/app-server/v2/HcodeBotConfigReadResponse";
import type { HcodeBotConfigWriteResponse } from "../generated/app-server/v2/HcodeBotConfigWriteResponse";
import type { HcodeDocsIndexSummaryResponse } from "../generated/app-server/v2/HcodeDocsIndexSummaryResponse";
import type { HcodeProviderConfigReadResponse } from "../generated/app-server/v2/HcodeProviderConfigReadResponse";
import type { HcodeProviderConfigWriteResponse } from "../generated/app-server/v2/HcodeProviderConfigWriteResponse";
import type { HcodeProviderDefaultsListResponse } from "../generated/app-server/v2/HcodeProviderDefaultsListResponse";
import type { HcodeSecretsReadResponse } from "../generated/app-server/v2/HcodeSecretsReadResponse";
import type { HcodeSettingsReadResponse } from "../generated/app-server/v2/HcodeSettingsReadResponse";
import type { ListMcpServerStatusResponse } from "../generated/app-server/v2/ListMcpServerStatusResponse";
import type { PluginListResponse } from "../generated/app-server/v2/PluginListResponse";
import type { SkillsListResponse } from "../generated/app-server/v2/SkillsListResponse";
import type { ThreadListResponse } from "../generated/app-server/v2/ThreadListResponse";
import type { ThreadReadResponse } from "../generated/app-server/v2/ThreadReadResponse";
import type { ThreadState } from "../features/threads/threadTypes";
import type { ApprovalRequestState } from "../features/threads/threadTypes";

export interface AppServerConnectionState {
  status: "connecting" | "connected" | "error";
  url: string;
  errorMessage: string | null;
  userAgent: string | null;
  codexHome: string | null;
  platformOs: string | null;
}

export interface AppServerRuntimeData {
  config: ConfigReadResponse | null;
  docsSummary: HcodeDocsIndexSummaryResponse | null;
  errors: Record<string, string>;
  botConfig: HcodeBotConfigReadResponse | null;
  hcodeSettings: HcodeSettingsReadResponse | null;
  pendingApprovals: ApprovalRequestState[];
  lastActionError: string | null;
  mcpServers: ListMcpServerStatusResponse | null;
  plugins: PluginListResponse | null;
  providerConfig: HcodeProviderConfigReadResponse | null;
  providerDefaults: HcodeProviderDefaultsListResponse | null;
  secrets: HcodeSecretsReadResponse | null;
  selectedThread: ThreadState | null;
  selectedThreadId: string | null;
  skills: SkillsListResponse | null;
  threadList: ThreadListResponse | null;
  threadRead: ThreadReadResponse | null;
}

export interface AppServerRuntimeState extends AppServerRuntimeData {
  connection: AppServerConnectionState;
}

export interface AppServerRuntimeController extends AppServerRuntimeState {
  answerApproval(id: string | number, decision: "accept" | "decline"): void;
  refresh(): void;
  saveBotConfig(configToml: string): Promise<HcodeBotConfigWriteResponse>;
  saveProviderConfig(configToml: string): Promise<HcodeProviderConfigWriteResponse>;
  sendMessage(text: string): Promise<void>;
  selectThread(threadId: string): Promise<void>;
  startThread(): Promise<void>;
}
