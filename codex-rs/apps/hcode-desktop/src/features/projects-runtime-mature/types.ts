/** Project is a Runtime working directory; task is an app-server thread. */
export type ProjectCapability = 'listDirectories' | 'selectDirectory' | 'recentDirectories' | 'metadata' | 'threads' | 'gitStatus' | 'toolchainStatus' | 'switchProject';
export interface ProjectCapabilities { [capability: string]: { available: boolean; reason?: string } }
export interface RuntimeProject { cwd: string; displayName?: string; metadata?: Array<{ label: string; value: string }>; git?: { branch?: string; dirty?: boolean; ahead?: number; behind?: number }; toolchain?: { label: string; status: 'ready' | 'warning' | 'error' | 'unknown'; detail?: string }; lastOpenedAt?: number; }
export interface ProjectThread { id: string; name?: string; preview?: string; cwd?: string; updatedAt: number; status: 'idle' | 'working' | 'archived'; }
export interface ProjectRuntimeError { title: string; message: string; details?: string; recoverable?: boolean; }
export interface ProjectsRuntimeSnapshot { projects: RuntimeProject[]; activeCwd?: string; threads: ProjectThread[]; capabilities: ProjectCapabilities; errors?: ProjectRuntimeError[]; refreshedAt: number; }
/** Host adapter over app-server cwd/thread/config APIs and the desktop's trusted directory picker. */
export interface ProjectsRuntimeController { load(signal?: AbortSignal): Promise<ProjectsRuntimeSnapshot>; selectDirectory?(): Promise<string | null>; switchProject?(cwd: string): Promise<RuntimeProject>; listThreads?(cwd: string, query?: string): Promise<ProjectThread[]>; }
export interface ProjectsRuntimeMatureProps { controller: ProjectsRuntimeController; className?: string; initialCwd?: string; onOpenThread?: (threadId: string) => void; onProjectChanged?: (cwd: string) => void; }
