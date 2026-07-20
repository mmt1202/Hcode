import type { CommandPlan, OutputChunk, TerminalAction, TerminalRuntimeBridge, TerminalSnapshot } from './types';

const unavailable = (message: string): TerminalAction => ({ availability: 'unavailable', message });
const reason = (error: unknown) => error instanceof Error ? error.message : String(error);

/** Redacts common credential forms before terminal output reaches UI or clipboard. */
export function redactTerminalOutput(value: string): string {
  return value
    .replace(/(authorization\s*[:=]\s*bearer\s+)[^\s]+/gi, '$1[REDACTED]')
    .replace(/\b(sk|rk|pk)_[A-Za-z0-9_-]{12,}\b/g, '$1_[REDACTED]')
    .replace(/\b(AWS|OPENAI|ANTHROPIC|API|TOKEN|SECRET)[A-Z0-9_]*\s*=\s*[^\s]+/gi, '$1=[REDACTED]');
}

export class TerminalRuntimeController {
  constructor(private readonly bridge?: TerminalRuntimeBridge) {}
  load(): TerminalSnapshot { return this.bridge ? { availability: 'ready', plan: this.bridge.currentPlan(), history: this.bridge.listHistory(), output: [], error: null } : { availability: 'unavailable', plan: null, history: null, output: [], error: '尚未接入 command/exec 与输出事件桥接。' }; }
  subscribe(plan: CommandPlan, receive: (chunk: OutputChunk) => void): () => void { return this.bridge ? this.bridge.subscribe(plan.processId, (chunk) => receive({ ...chunk, text: redactTerminalOutput(chunk.text) })) : () => undefined; }
  async start(plan: CommandPlan): Promise<TerminalAction> { if (!this.bridge) return unavailable('没有可用 command/exec 桥接，模块不会执行 shell。'); try { await this.bridge.start(plan); return { availability: 'ready', message: '已将命令计划提交给现有 Runtime。' }; } catch (error) { return { availability: 'error', message: `启动失败：${reason(error)}` }; } }
  async terminate(processId: string): Promise<TerminalAction> { if (!this.bridge) return unavailable('没有可用 command/exec/terminate 桥接。'); try { await this.bridge.terminate(processId); return { availability: 'ready', message: '已请求 Runtime 终止进程。' }; } catch (error) { return { availability: 'error', message: `取消失败：${reason(error)}` }; } }
  async reconnect(processId: string): Promise<TerminalAction> { if (!this.bridge) return unavailable('没有可用连接恢复桥接。连接关闭后的进程不能由此模块伪造恢复。'); try { await this.bridge.reconnect(processId); return { availability: 'ready', message: '已请求重新订阅 Runtime 输出。' }; } catch (error) { return { availability: 'error', message: `重连失败：${reason(error)}` }; } }
}
