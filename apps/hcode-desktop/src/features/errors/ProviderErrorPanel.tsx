import { AlertCircle, ArrowRight, Clock, CreditCard, Key, RefreshCcw, Wifi, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

export type ProviderErrorType =
  | "rate_limit"
  | "quota_exceeded"
  | "auth_failed"
  | "network_error"
  | "timeout"
  | "model_unavailable"
  | "unknown";

export interface ProviderError {
  type: ProviderErrorType;
  message: string;
  provider?: string;
  modelId?: string;
  retryAfter?: number;
  quotaInfo?: {
    used: number;
    limit: number;
    resetAt?: number;
  };
  statusCode?: number;
}

interface ProviderErrorPanelProps {
  error: ProviderError;
  onRetry?: () => void;
  onDismiss?: () => void;
  onOpenSettings?: () => void;
}

export function ProviderErrorPanel({ error, onRetry, onDismiss, onOpenSettings }: ProviderErrorPanelProps) {
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!error.retryAfter) return;
    setRetryCountdown(error.retryAfter);
    const timer = window.setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev === null || prev <= 1) {
          window.clearInterval(timer);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [error.retryAfter]);

  const isRetryDisabled = retryCountdown !== null && retryCountdown > 0;

  return (
    <div className={`provider-error-panel provider-error-panel--${error.type}`} role="alert">
      <div className="provider-error-panel__icon">
        {error.type === "rate_limit" && <Clock size={20} />}
        {error.type === "quota_exceeded" && <CreditCard size={20} />}
        {error.type === "auth_failed" && <Key size={20} />}
        {error.type === "network_error" && <WifiOff size={20} />}
        {error.type === "timeout" && <Clock size={20} />}
        {error.type === "model_unavailable" && <AlertCircle size={20} />}
        {error.type === "unknown" && <AlertCircle size={20} />}
      </div>
      <div className="provider-error-panel__content">
        <h3>{getErrorTitle(error)}</h3>
        <p>{error.message}</p>
        {error.type === "rate_limit" && retryCountdown !== null && retryCountdown > 0 && (
          <div className="provider-error-panel__countdown">
            <Clock size={14} />
            <span>可在 {retryCountdown} 秒后重试</span>
          </div>
        )}
        {error.type === "quota_exceeded" && error.quotaInfo && (
          <div className="provider-error-panel__quota">
            <div className="provider-error-panel__quota-bar">
              <div
                className="provider-error-panel__quota-fill"
                style={{ width: `${Math.min(100, (error.quotaInfo.used / error.quotaInfo.limit) * 100)}%` }}
              />
            </div>
            <p>
              已用 {formatNumber(error.quotaInfo.used)} / {formatNumber(error.quotaInfo.limit)} tokens
              {error.quotaInfo.resetAt && ` · 重置于 ${formatResetTime(error.quotaInfo.resetAt)}`}
            </p>
          </div>
        )}
        {error.provider && (
          <p className="provider-error-panel__meta">
            <small>提供商: {error.provider}{error.modelId ? ` · 模型: ${error.modelId}` : ""}</small>
          </p>
        )}
      </div>
      <div className="provider-error-panel__actions">
        {onRetry && error.type !== "auth_failed" && error.type !== "quota_exceeded" && (
          <button
            disabled={isRetryDisabled}
            onClick={onRetry}
            type="button"
          >
            <RefreshCcw size={14} />
            {isRetryDisabled ? `${retryCountdown}s 后重试` : "重试"}
          </button>
        )}
        {error.type === "auth_failed" && onOpenSettings && (
          <button onClick={onOpenSettings} type="button">
            <Key size={14} />
            配置 API Key
          </button>
        )}
        {error.type === "quota_exceeded" && onOpenSettings && (
          <button onClick={onOpenSettings} type="button">
            <ArrowRight size={14} />
            查看用量
          </button>
        )}
        {onDismiss && (
          <button className="provider-error-panel__dismiss" onClick={onDismiss} type="button">
            关闭
          </button>
        )}
      </div>
    </div>
  );
}

export function parseProviderError(error: unknown): ProviderError | null {
  if (!error) return null;

  const errorObj = error as Record<string, unknown>;
  const message = String(errorObj.message ?? errorObj.error ?? "未知错误");
  const statusCode = typeof errorObj.statusCode === "number" ? errorObj.statusCode :
                     typeof errorObj.status === "number" ? errorObj.status : undefined;

  // Rate limit (429)
  if (statusCode === 429 || /rate.?limit|too.?many.?requests/i.test(message)) {
    const retryAfter = extractRetryAfter(errorObj);
    return {
      message: message || "请求过于频繁，已触发速率限制",
      provider: extractProvider(errorObj),
      retryAfter,
      statusCode,
      type: "rate_limit",
    };
  }

  // Quota exceeded (402, 403)
  if (statusCode === 402 || statusCode === 403 || /quota|billing|insufficient.*credits|usage.*limit/i.test(message)) {
    return {
      message: message || "API 配额已用尽",
      provider: extractProvider(errorObj),
      quotaInfo: extractQuotaInfo(errorObj),
      statusCode,
      type: "quota_exceeded",
    };
  }

  // Auth failed (401)
  if (statusCode === 401 || /auth|unauthorized|invalid.*key|api.*key/i.test(message)) {
    return {
      message: message || "API 密钥无效或已过期",
      provider: extractProvider(errorObj),
      statusCode,
      type: "auth_failed",
    };
  }

  // Network error
  if (/network|connect|econnrefused|enotfound|timeout|fetch.*failed/i.test(message)) {
    return {
      message: message || "网络连接失败",
      provider: extractProvider(errorObj),
      type: statusCode === 408 ? "timeout" : "network_error",
    };
  }

  // Model unavailable (503, 504)
  if (statusCode === 503 || statusCode === 504 || /service.*unavailable|model.*unavailable|overloaded/i.test(message)) {
    return {
      message: message || "模型服务暂时不可用",
      modelId: extractModelId(errorObj),
      provider: extractProvider(errorObj),
      statusCode,
      type: "model_unavailable",
    };
  }

  // Unknown error with status code
  if (statusCode && statusCode >= 400) {
    return {
      message,
      provider: extractProvider(errorObj),
      statusCode,
      type: "unknown",
    };
  }

  return null;
}

function getErrorTitle(error: ProviderError): string {
  switch (error.type) {
    case "rate_limit": return "请求频率超限";
    case "quota_exceeded": return "API 配额已用尽";
    case "auth_failed": return "身份验证失败";
    case "network_error": return "网络连接失败";
    case "timeout": return "请求超时";
    case "model_unavailable": return "模型服务不可用";
    default: return "请求失败";
  }
}

function extractRetryAfter(error: Record<string, unknown>): number | undefined {
  if (typeof error.retryAfter === "number") return error.retryAfter;
  const match = String(error.message ?? "").match(/retry.*?(\d+)\s*seconds?/i);
  return match ? Number(match[1]) : undefined;
}

function extractProvider(error: Record<string, unknown>): string | undefined {
  return typeof error.provider === "string" ? error.provider : undefined;
}

function extractModelId(error: Record<string, unknown>): string | undefined {
  return typeof error.modelId === "string" ? error.modelId :
         typeof error.model === "string" ? error.model : undefined;
}

function extractQuotaInfo(error: Record<string, unknown>): ProviderError["quotaInfo"] {
  const quota = error.quota as Record<string, unknown> | undefined;
  if (!quota) return undefined;
  const used = typeof quota.used === "number" ? quota.used : 0;
  const limit = typeof quota.limit === "number" ? quota.limit : 0;
  const resetAt = typeof quota.resetAt === "number" ? quota.resetAt : undefined;
  return { limit, resetAt, used };
}

function formatNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function formatResetTime(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (diffHours > 24) return date.toLocaleDateString();
  if (diffHours > 0) return `${diffHours}小时${diffMinutes}分钟`;
  if (diffMinutes > 0) return `${diffMinutes}分钟`;
  return "即将重置";
}
