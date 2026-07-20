import type {
  ApprovalQueueBridge,
  AutomationActionResult,
  AutomationEvent,
  AutomationRequest,
  AutomationRuntimeSnapshot,
  AutomationRuntimeState,
  BotRuntimeStatus,
} from './types';

interface AutomationStateResponse {
  backgroundPolicy: AutomationRuntimeState['backgroundPolicy'];
  clientConnected: boolean;
  jobCount: number;
  pendingRecoveryCount: number;
  notificationPendingCount: number;
  recovered: AutomationRuntimeState['recovered'];
}

interface AutomationEventExportResponse {
  events: AutomationEvent[];
}

interface BotStatusResponse {
  exists: boolean;
  enabled: boolean;
  valid: boolean;
  connections: BotRuntimeStatus['connections'];
  issues: BotRuntimeStatus['issues'];
}

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function unavailable(message: string): AutomationActionResult {
  return { availability: 'unavailable', message };
}

export class AutomationRuntimeController {
  constructor(
    private readonly request: AutomationRequest,
    private readonly approvalQueue?: ApprovalQueueBridge,
  ) {}

  async load(now = Date.now()): Promise<AutomationRuntimeSnapshot> {
    const [automation, bot] = await Promise.all([
      this.loadAutomation(now),
      this.loadBotStatus(),
    ]);
    return {
      automation,
      bot,
      approvals: this.approvalQueue?.listPending() ?? null,
    };
  }

  async retry(jobId: string): Promise<AutomationActionResult> {
    if (!jobId.trim()) return unavailable('未提供自动化任务 ID，无法确认重试。');
    return unavailable('当前 app-server 未提供自动化重试 API；不会创建第二执行内核。');
  }

  async cancel(jobId: string): Promise<AutomationActionResult> {
    if (!jobId.trim()) return unavailable('未提供自动化任务 ID，无法确认取消。');
    return unavailable('当前 app-server 未提供自动化取消 API；未对运行中的 Core turn 执行任何操作。');
  }

  async resolveApproval(id: string, decision: 'approve' | 'deny'): Promise<AutomationActionResult> {
    if (!this.approvalQueue) return unavailable('审批队列尚未接入 Runtime 的 server-request 桥接。');
    try {
      await this.approvalQueue.resolve(id, decision);
      return { availability: 'ready', message: decision === 'approve' ? '审批已提交。' : '拒绝已提交。' };
    } catch (error) {
      return { availability: 'error', message: `提交审批失败：${messageFrom(error)}` };
    }
  }

  private async loadAutomation(now: number): Promise<AutomationRuntimeState> {
    try {
      const state = await this.request('hcodeAutomation/state/read', {
        now: Math.floor(now / 1000),
        clientConnected: true,
      }) as AutomationStateResponse;
      const exported = await this.request('hcodeAutomation/event/export', {}) as AutomationEventExportResponse;
      return {
        availability: 'ready',
        backgroundPolicy: state.backgroundPolicy,
        clientConnected: state.clientConnected,
        jobCount: state.jobCount,
        pendingRecoveryCount: state.pendingRecoveryCount,
        notificationPendingCount: state.notificationPendingCount,
        recovered: state.recovered,
        events: exported.events,
        error: null,
      };
    } catch (error) {
      return {
        availability: 'error',
        backgroundPolicy: null,
        clientConnected: null,
        jobCount: null,
        pendingRecoveryCount: null,
        notificationPendingCount: null,
        recovered: [],
        events: [],
        error: messageFrom(error),
      };
    }
  }

  private async loadBotStatus(): Promise<BotRuntimeStatus> {
    try {
      const status = await this.request('hcodeBot/status/read', {}) as BotStatusResponse;
      return { availability: 'ready', ...status, error: null };
    } catch (error) {
      return {
        availability: 'error',
        exists: null,
        enabled: null,
        valid: null,
        connections: [],
        issues: [],
        error: messageFrom(error),
      };
    }
  }
}
