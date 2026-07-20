import { AlertCircle, RefreshCcw, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface StreamRecoveryState {
  threadId: string;
  turnId: string;
  lastEventId: string | null;
  accumulatedText: string;
  toolCalls: Array<{ id: string; name: string; status: "pending" | "completed" | "failed" }>;
  timestamp: number;
}

export function useStreamRecovery(threadId: string | null, activeTurnId: string | null) {
  const [recoveryState, setRecoveryState] = useState<StreamRecoveryState | null>(null);
  const [isRecovering, setIsRecovering] = useState(false);

  // Save stream state periodically
  const saveStreamState = (state: Partial<StreamRecoveryState>) => {
    if (!threadId || !activeTurnId) return;
    const current = getRecoveryState(threadId);
    const updated: StreamRecoveryState = {
      accumulatedText: current?.accumulatedText ?? "",
      lastEventId: current?.lastEventId ?? null,
      threadId,
      timestamp: Date.now(),
      toolCalls: current?.toolCalls ?? [],
      turnId: activeTurnId,
      ...state,
    };
    saveRecoveryState(threadId, updated);
    setRecoveryState(updated);
  };

  // Restore stream state on mount
  useEffect(() => {
    if (!threadId) return;
    const saved = getRecoveryState(threadId);
    if (saved && Date.now() - saved.timestamp < 300000) { // 5 minutes
      setRecoveryState(saved);
    }
  }, [threadId]);

  // Clear recovery state when turn completes
  useEffect(() => {
    if (!threadId || activeTurnId) return;
    clearRecoveryState(threadId);
    setRecoveryState(null);
  }, [threadId, activeTurnId]);

  const recoverStream = async (onRecover: (state: StreamRecoveryState) => Promise<void>) => {
    if (!recoveryState || isRecovering) return;
    setIsRecovering(true);
    try {
      await onRecover(recoveryState);
      clearRecoveryState(recoveryState.threadId);
      setRecoveryState(null);
    } finally {
      setIsRecovering(false);
    }
  };

  return { isRecovering, recoverStream, recoveryState, saveStreamState };
}

interface ConnectionRecoveryProps {
  isConnected: boolean;
  isReconnecting: boolean;
  onRetry: () => void;
  lastError?: string;
}

export function ConnectionRecoveryBanner({
  isConnected,
  isReconnecting,
  onRetry,
  lastError,
}: ConnectionRecoveryProps) {
  const [showBanner, setShowBanner] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const lastConnectedRef = useRef(isConnected);

  useEffect(() => {
    if (!isConnected && lastConnectedRef.current) {
      setShowBanner(true);
      setRetryCount(0);
    }
    if (isConnected && !lastConnectedRef.current) {
      setShowBanner(false);
      setRetryCount(0);
    }
    lastConnectedRef.current = isConnected;
  }, [isConnected]);

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    onRetry();
  };

  if (!showBanner || isConnected) return null;

  return (
    <div className="connection-recovery-banner" role="alert">
      <div className="connection-recovery-banner__icon">
        <Wifi size={18} />
      </div>
      <div className="connection-recovery-banner__content">
        <strong>{isReconnecting ? "正在重新连接..." : "连接已断开"}</strong>
        <p>{lastError || "与 HCode Runtime 的连接中断"}</p>
        {retryCount > 0 && <small>已重试 {retryCount} 次</small>}
      </div>
      {!isReconnecting && (
        <button onClick={handleRetry} type="button">
          <RefreshCcw size={14} />
          重试连接
        </button>
      )}
    </div>
  );
}

interface RuntimeCrashRecoveryProps {
  hasCrashed: boolean;
  onRestart: () => void;
  onRecover: () => void;
  recoveryData?: {
    draftText?: string;
    attachments?: Array<{ path: string; name: string }>;
    threadId?: string;
  };
}

export function RuntimeCrashRecovery({
  hasCrashed,
  onRestart,
  onRecover,
  recoveryData,
}: RuntimeCrashRecoveryProps) {
  const [isRecovering, setIsRecovering] = useState(false);

  const handleRecover = async () => {
    setIsRecovering(true);
    try {
      await onRecover();
    } finally {
      setIsRecovering(false);
    }
  };

  if (!hasCrashed) return null;

  return (
    <div className="runtime-crash-recovery" role="alert">
      <div className="runtime-crash-recovery__icon">
        <AlertCircle size={24} />
      </div>
      <div className="runtime-crash-recovery__content">
        <h3>HCode Runtime 已停止</h3>
        <p>Runtime 进程异常退出，您的工作已自动保存。</p>
        {recoveryData?.draftText && (
          <details>
            <summary>查看已保存的草稿内容</summary>
            <pre>{recoveryData.draftText.slice(0, 200)}...</pre>
          </details>
        )}
        <div className="runtime-crash-recovery__actions">
          <button disabled={isRecovering} onClick={handleRecover} type="button">
            <RefreshCcw size={14} />
            {isRecovering ? "恢复中..." : "恢复并重启"}
          </button>
          <button onClick={onRestart} type="button">
            仅重启 Runtime
          </button>
        </div>
      </div>
    </div>
  );
}

export function useOperationRecovery() {
  const [failedOperations, setFailedOperations] = useState<Array<{
    id: string;
    type: string;
    payload: unknown;
    error: string;
    timestamp: number;
  }>>([]);

  const recordFailure = (type: string, payload: unknown, error: string) => {
    const operation = {
      error,
      id: `${type}-${Date.now()}`,
      payload,
      timestamp: Date.now(),
      type,
    };
    setFailedOperations((ops) => [...ops, operation]);
  };

  const retryOperation = async (id: string, executor: (payload: unknown) => Promise<void>) => {
    const operation = failedOperations.find((op) => op.id === id);
    if (!operation) return;
    try {
      await executor(operation.payload);
      setFailedOperations((ops) => ops.filter((op) => op.id !== id));
    } catch (error) {
      // Update error message
      setFailedOperations((ops) =>
        ops.map((op) =>
          op.id === id ? { ...op, error: error instanceof Error ? error.message : String(error) } : op
        )
      );
      throw error;
    }
  };

  const dismissOperation = (id: string) => {
    setFailedOperations((ops) => ops.filter((op) => op.id !== id));
  };

  return { dismissOperation, failedOperations, recordFailure, retryOperation };
}

function getRecoveryState(threadId: string): StreamRecoveryState | null {
  try {
    const json = sessionStorage.getItem(`hcode:recovery:${threadId}`);
    return json ? JSON.parse(json) as StreamRecoveryState : null;
  } catch {
    return null;
  }
}

function saveRecoveryState(threadId: string, state: StreamRecoveryState) {
  try {
    sessionStorage.setItem(`hcode:recovery:${threadId}`, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

function clearRecoveryState(threadId: string) {
  try {
    sessionStorage.removeItem(`hcode:recovery:${threadId}`);
  } catch {
    // Ignore storage errors
  }
}
