import { useEffect, useState } from "react";

export function InlineConfirmButton({
  children,
  confirmLabel = "确认",
  disabled = false,
  onConfirm,
  timeoutMs = 5000,
  className = "",
}: {
  children: string;
  confirmLabel?: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<void>;
  timeoutMs?: number;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);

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
  >{armed ? confirmLabel : children}</button>;
}
