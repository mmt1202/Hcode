import clsx from "clsx";
import { forwardRef, type ButtonHTMLAttributes } from "react";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: "sm" | "md";
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      className,
      label,
      size = "md",
      title = label,
      type = "button",
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        aria-label={label}
        className={clsx("ui-icon-button", `ui-icon-button-${size}`, className)}
        title={title}
        type={type}
        {...props}
      />
    );
  },
);
