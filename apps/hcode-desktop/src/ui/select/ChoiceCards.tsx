import clsx from "clsx";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import "./select.css";
import "./settingsIntegration.css";

export type ChoiceCardOption<T extends string = string> = {
  value: T;
  label: string;
  description: string;
  icon?: ReactNode;
  badge?: string;
  tone?: "default" | "safe" | "warning" | "danger";
  disabled?: boolean;
};

export function ChoiceCards<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  columns = 3,
  disabled = false,
}: {
  value: T;
  options: readonly ChoiceCardOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  columns?: 2 | 3 | 4;
  disabled?: boolean;
}) {
  return (
    <div
      aria-label={ariaLabel}
      className={clsx("hcode-choice-cards", className)}
      data-columns={columns}
      role="radiogroup"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            aria-checked={selected}
            className="hcode-choice-card"
            data-selected={selected || undefined}
            data-tone={option.tone ?? "default"}
            disabled={disabled || option.disabled}
            key={option.value}
            onClick={() => onChange(option.value)}
            role="radio"
            type="button"
          >
            <span className="hcode-choice-card-topline">
              {option.icon ? <span className="hcode-choice-card-icon">{option.icon}</span> : null}
              {option.badge ? <span className="hcode-choice-card-badge">{option.badge}</span> : null}
              <Check aria-hidden="true" className="hcode-choice-card-check" size={15} />
            </span>
            <span className="hcode-choice-card-copy">
              <strong>{option.label}</strong>
              <small>{option.description}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
