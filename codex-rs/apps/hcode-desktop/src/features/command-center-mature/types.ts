export type CommandCategory =
  | 'command'
  | 'project'
  | 'task'
  | 'file'
  | 'skill'
  | 'extension'
  | 'setting'
  | 'harmony';

export interface CommandCapability {
  available: boolean;
  reason?: string;
}

export type CommandCenterCapabilities = Record<CommandCategory, CommandCapability>;

export interface CommandCenterItem {
  id: string;
  category: CommandCategory;
  title: string;
  subtitle?: string;
  description?: string;
  icon?: string;
  keywords?: string[];
  shortcut?: string[];
  badge?: string;
  disabled?: boolean;
  unavailableReason?: string;
}

export interface CommandCenterSection {
  category: CommandCategory;
  label?: string;
  items: CommandCenterItem[];
}

export interface CommandCenterSnapshot {
  sections: CommandCenterSection[];
  capabilities: CommandCenterCapabilities;
}

export interface CommandSearchContext {
  projectId?: string;
  taskId?: string;
  workspaceRoot?: string;
}

export interface CommandCenterController {
  load(context: CommandSearchContext, signal?: AbortSignal): Promise<CommandCenterSnapshot>;
  search(query: string, context: CommandSearchContext, signal?: AbortSignal): Promise<CommandCenterSnapshot>;
  execute(item: CommandCenterItem, context: CommandSearchContext): Promise<void>;
}

export interface CommandCenterProps {
  open: boolean;
  controller: CommandCenterController;
  context?: CommandSearchContext;
  initialQuery?: string;
  onOpenChange(open: boolean): void;
}

