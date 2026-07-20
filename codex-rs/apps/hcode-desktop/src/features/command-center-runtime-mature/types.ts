export type RuntimeCommandScope = 'global' | 'project' | 'task' | 'terminal' | 'approval' | 'settings' | 'extension';
export type RuntimeMenu = 'file' | 'edit' | 'view' | 'help';
export interface RuntimeCommandContext { projectCwd?: string; threadId?: string; terminalId?: string; approvalId?: string; activeElement?: string; }
export interface RuntimeCommand { id: string; title: string; scope: RuntimeCommandScope; menu?: RuntimeMenu; description?: string; keywords?: string[]; shortcut?: string; enabled?: boolean; unavailableReason?: string; handlerId?: string; }
export interface RuntimeCommandSnapshot { commands: RuntimeCommand[]; menus: Record<RuntimeMenu, string[]>; context: RuntimeCommandContext; refreshedAt: number; }
export interface RuntimeCommandError { title: string; message: string; }
/** Host registers real app/server/Electron-safe actions and resolves command availability from current context. */
export interface CommandCenterRuntimeController { load(context: RuntimeCommandContext, signal?: AbortSignal): Promise<RuntimeCommandSnapshot>; execute(commandId: string, context: RuntimeCommandContext): Promise<void>; }
export interface CommandCenterRuntimeMatureProps { controller: CommandCenterRuntimeController; context?: RuntimeCommandContext; className?: string; onOpenChange?: (open: boolean) => void; initialOpen?: boolean; }
