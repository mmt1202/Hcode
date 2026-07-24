import { useEffect, useState, type ReactNode } from "react";

export function InlineConfirmButton({
  children,
  label,
  confirmLabel = "确认",
  disabled = false,
  onConfirm,
  timeoutMs = 5000,
  className = "",
}: {
  children?: ReactNode;
  label?: string;
  confirmLabel?: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<void>;
  timeoutMs?: number;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const idleLabel = children ?? label ?? "操作";

  useEffect(() => {
    if (!armed) return;
    const timeout = window.setTimeout(() => setArmed(false), timeoutMs);
    return () => window.clearTimeout(timeout);
  }, [armed, timeoutMs]);

  return <button
    className={className}
    disabled={disabled}
    type="button"
    onBlur={() => setArmed(false)}
    onClick={() => {
      if (!armed) {
        setArmed(true);
        return;
      }
      setArmed(false);
      void onConfirm();
    }}
  >{armed ? confirmLabel : idleLabel}</button>;
}
