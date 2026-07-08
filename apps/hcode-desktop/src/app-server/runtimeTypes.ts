import type { ConfigReadResponse } from "../generated/app-server/v2/ConfigReadResponse";
import type { HcodeDocsIndexSummaryResponse } from "../generated/app-server/v2/HcodeDocsIndexSummaryResponse";
import type { HcodeProviderConfigReadResponse } from "../generated/app-server/v2/HcodeProviderConfigReadResponse";
import type { HcodeProviderDefaultsListResponse } from "../generated/app-server/v2/HcodeProviderDefaultsListResponse";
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
  pendingApprovals: ApprovalRequestState[];
  lastActionError: string | null;
  mcpServers: ListMcpServerStatusResponse | null;
  plugins: PluginListResponse | null;
  providerConfig: HcodeProviderConfigReadResponse | null;
  providerDefaults: HcodeProviderDefaultsListResponse | null;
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
  sendMessage(text: string): Promise<void>;
  selectThread(threadId: string): Promise<void>;
  startThread(): Promise<void>;
}
