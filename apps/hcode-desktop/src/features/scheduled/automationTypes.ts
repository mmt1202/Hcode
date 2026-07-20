export type AutomationCadence = "once" | "hourly" | "daily" | "weekly";

export interface DesktopAutomation {
  cadence: AutomationCadence;
  createdAt: number;
  cwd: string;
  enabled: boolean;
  id: string;
  lastError: string | null;
  lastRunAt: number | null;
  lastThreadId: string | null;
  name: string;
  nextRunAt: number;
  prompt: string;
  updatedAt: number;
}

export type DesktopAutomationDraft = Pick<
  DesktopAutomation,
  "cadence" | "cwd" | "enabled" | "name" | "nextRunAt" | "prompt"
> & { id?: string };

export interface DesktopAutomationRunUpdate {
  enabled: boolean;
  id: string;
  lastError: string | null;
  lastRunAt: number;
  lastThreadId: string | null;
  nextRunAt: number;
}
