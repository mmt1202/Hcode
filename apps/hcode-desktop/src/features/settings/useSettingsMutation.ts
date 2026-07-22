import { useCallback, useRef, useState } from "react";

export type SettingsMutationOptions<TSnapshot> = {
  reload?: () => Promise<TSnapshot | void>;
  onChanged?: (snapshot: TSnapshot | void) => void;
  defaultError?: string;
};

export function useSettingsMutation<TSnapshot = void>({
  reload,
  onChanged,
  defaultError = "设置修改失败",
}: SettingsMutationOptions<TSnapshot> = {}) {
  const inFlightRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const clearFeedback = useCallback(() => {
    setError(null);
    setWarning(null);
    setSuccess(null);
  }, []);

  const mutate = useCallback(async <TResult,>(
    mutation: () => Promise<TResult>,
    options: {
      success?: string | ((result: TResult) => string | null | undefined);
      warning?: (result: TResult) => string | null | undefined;
      reload?: boolean;
    } = {},
  ): Promise<TResult | null> => {
    if (inFlightRef.current) return null;
    inFlightRef.current = true;
    setBusy(true);
    clearFeedback();
    try {
      const result = await mutation();
      const resultWarning = options.warning?.(result) ?? inferWarning(result);
      if (resultWarning) setWarning(resultWarning);
      const successMessage = typeof options.success === "function" ? options.success(result) : options.success;
      if (successMessage) setSuccess(successMessage);
      if (options.reload !== false && reload) {
        const snapshot = await reload();
        onChanged?.(snapshot);
      }
      return result;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause || defaultError));
      return null;
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }, [clearFeedback, defaultError, onChanged, reload]);

  return { busy, clearFeedback, error, mutate, setError, setSuccess, setWarning, success, warning };
}

function inferWarning(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object" && "warning" in value) {
    const warning = (value as { warning?: unknown }).warning;
    return typeof warning === "string" && warning.trim() ? warning.trim() : null;
  }
  return null;
}
