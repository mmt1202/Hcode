import clsx from "clsx";
import type { ReactNode } from "react";
import "./select.css";
import "./settingsIntegration.css";

export type SegmentedControlOption<T extends string = string> = {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
};

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  disabled = false,
  size = "md",
}: {
  value: T;
  options: readonly SegmentedControlOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <div aria-label={ariaLabel} className={clsx("hcode-segmented", `hcode-segmented-${size}`, className)} role="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            aria-checked={selected}
            className="hcode-segmented-option"
            disabled={disabled || option.disabled}
            key={option.value}
            onClick={() => onChange(option.value)}
            role="radio"
            type="button"
          >
            {option.icon ? <span className="hcode-segmented-icon">{option.icon}</span> : null}
            <span className="hcode-segmented-copy">
              <strong>{option.label}</strong>
              {option.description ? <small>{option.description}</small> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
