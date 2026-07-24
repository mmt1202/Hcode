import type { MutableRefObject } from "react";
import type { CommandExecOutputDeltaNotification } from "../../generated/app-server/v2/CommandExecOutputDeltaNotification";
import type { AppServerRuntimeState } from "../runtimeTypes";
import type { createRuntimeClient } from "../runtimeClient";

export type RuntimeClient = ReturnType<typeof createRuntimeClient>;

let activeRuntimeClientRef: MutableRefObject<RuntimeClient | null> | null = null;

export type RuntimeErrorScope =
  | "connection"
  | "thread"
  | "turn"
  | "approval"
  | "capability"
  | "hcode"
  | "desktop";

export interface RuntimeContext {
  readonly client: RuntimeClient | null;
  readonly clientRef: MutableRefObject<RuntimeClient | null>;
  readonly commandOutputHandlersRef: MutableRefObject<Map<string, (notification: CommandExecOutputDeltaNotification) => void>>;
  readonly stateRef: MutableRefObject<AppServerRuntimeState | null>;
  readonly workspaceRootRef: MutableRefObject<string | null>;
  getState(): AppServerRuntimeState;
  updateState(
    updater: (current: AppServerRuntimeState) => AppServerRuntimeState,
  ): void;
  reportError(scope: RuntimeErrorScope, error: unknown): void;
}

export interface OptionalRequestResult<T> {
  data: T | null;
  error: string | null;
  label: string;
}

export async function optionalRequest<T>(
  label: string,
  request: Promise<T>,
): Promise<OptionalRequestResult<T>> {
  try {
    return { data: await request, error: null, label };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown request failure",
      label,
    };
  }
}

export function mergeOptionalRequestError(
  errors: Record<string, string>,
  result: { error: string | null; label: string },
) {
  if (result.error) {
    return { ...errors, [result.label]: result.error };
  }

  return Object.fromEntries(
    Object.entries(errors).filter(([key]) => key !== result.label),
  );
}

export function workspaceRootsParam(workspaceRoot: string | null | undefined) {
  return workspaceRoot ? [workspaceRoot] : [];
}

export function unavailableOptionalRequest(label: string, error: string) {
  return Promise.resolve({ data: null, error, label });
}

export function requireWorkspaceRootForAction(
  workspaceRoot: string | null | undefined,
  action: string,
) {
  if (workspaceRoot) {
    return workspaceRoot;
  }

  throw new Error(`请选择工作区后再${action}`);
}

export function getActiveRuntimeClient() {
  const client = activeRuntimeClientRef?.current ?? null;
  if (!client) {
    throw new Error("app-server 主连接尚未就绪");
  }
  return client;
}

export function bindRuntimeContext(context: RuntimeContext) {
  activeRuntimeClientRef = context.clientRef;
  return {
    clientRef: context.clientRef,
    commandOutputHandlersRef: context.commandOutputHandlersRef,
    setState: context.updateState,
    stateRef: context.stateRef,
    workspaceRootRef: context.workspaceRootRef,
  };
}
