import clsx from "clsx";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "./select.css";

export type HCodeSelectSize = "sm" | "md";
export type HCodeSelectVariant = "default" | "subtle" | "toolbar";

export type HCodeSelectOption<T extends string = string> = {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  group?: string;
  icon?: ReactNode;
  disabled?: boolean;
  keywords?: string[];
};

export type HCodeSelectProps<T extends string = string> = {
  value: T;
  options: readonly HCodeSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  emptyLabel?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  size?: HCodeSelectSize;
  variant?: HCodeSelectVariant;
};

type PopupPosition = {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  side: "top" | "bottom";
};

const viewportGap = 8;
const popupGap = 6;

function normalizeSearch(value: string) {
  return value.trim().toLocaleLowerCase();
}

function optionSearchText(option: HCodeSelectOption) {
  return [option.label, option.description, option.badge, option.group, ...(option.keywords ?? [])]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
}

function nextEnabledIndex<T extends string>(
  options: readonly HCodeSelectOption<T>[],
  start: number,
  direction: 1 | -1,
) {
  if (!options.length) return -1;
  for (let offset = 1; offset <= options.length; offset += 1) {
    const index = (start + offset * direction + options.length) % options.length;
    if (!options[index]?.disabled) return index;
  }
  return -1;
}

export function HCodeSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  disabled = false,
  emptyLabel = "没有可用选项",
  id,
  name,
  placeholder = "请选择",
  searchable = false,
  searchPlaceholder = "搜索选项",
  size = "md",
  variant = "default",
}: HCodeSelectProps<T>) {
  const generatedId = useId();
  const controlId = id ?? `hcode-select-${generatedId}`;
  const listboxId = `${controlId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<PopupPosition | null>(null);

  const selected = options.find((option) => option.value === value) ?? null;
  const filteredOptions = useMemo(() => {
    const normalized = normalizeSearch(query);
    if (!normalized) return [...options];
    return options.filter((option) => optionSearchText(option).includes(normalized));
  }, [options, query]);

  const groupedOptions = useMemo(() => {
    const groups = new Map<string, HCodeSelectOption<T>[]>();
    for (const option of filteredOptions) {
      const group = option.group ?? "";
      groups.set(group, [...(groups.get(group) ?? []), option]);
    }
    return [...groups.entries()];
  }, [filteredOptions]);

  function updatePosition() {
    const trigger = triggerRef.current;
    const popup = popupRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const preferredWidth = Math.max(rect.width, 220);
    const width = Math.min(preferredWidth, Math.max(220, window.innerWidth - viewportGap * 2));
    const popupHeight = Math.min(popup?.scrollHeight ?? 320, Math.max(180, window.innerHeight - viewportGap * 2));
    const spaceBelow = window.innerHeight - rect.bottom - viewportGap;
    const spaceAbove = rect.top - viewportGap;
    const side: PopupPosition["side"] = spaceBelow >= Math.min(popupHeight, 280) || spaceBelow >= spaceAbove ? "bottom" : "top";
    const maxHeight = Math.max(150, side === "bottom" ? spaceBelow - popupGap : spaceAbove - popupGap);
    const left = Math.min(Math.max(viewportGap, rect.left), Math.max(viewportGap, window.innerWidth - width - viewportGap));
    const top = side === "bottom"
      ? rect.bottom + popupGap
      : Math.max(viewportGap, rect.top - Math.min(popupHeight, maxHeight) - popupGap);
    setPosition({ left, top, width, maxHeight, side });
  }

  function close({ restoreFocus = true } = {}) {
    setOpen(false);
    setQuery("");
    setActiveIndex(-1);
    setPosition(null);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function openSelect() {
    if (disabled) return;
    setOpen(true);
    const selectedIndex = filteredOptions.findIndex((option) => option.value === value && !option.disabled);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : nextEnabledIndex(filteredOptions, -1, 1));
  }

  function commit(option: HCodeSelectOption<T>) {
    if (option.disabled) return;
    onChange(option.value);
    close();
  }

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const frame = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(frame);
  }, [open, filteredOptions.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      close({ restoreFocus: false });
    };
    const onViewportChange = () => updatePosition();
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    window.visualViewport?.addEventListener("resize", onViewportChange);
    window.visualViewport?.addEventListener("scroll", onViewportChange);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
      window.visualViewport?.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("scroll", onViewportChange);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      if (searchable) searchRef.current?.focus();
      else popupRef.current?.focus();
    });
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    const selectedIndex = filteredOptions.findIndex((option) => option.value === value && !option.disabled);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : nextEnabledIndex(filteredOptions, -1, 1));
  }, [filteredOptions, open, value]);

  function handleKeyboard(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => nextEnabledIndex(filteredOptions, current, direction));
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(nextEnabledIndex(filteredOptions, -1, 1));
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(nextEnabledIndex(filteredOptions, 0, -1));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const option = filteredOptions[activeIndex];
      if (option) commit(option);
    }
  }

  const popup = open && position ? createPortal(
    <div
      aria-activedescendant={activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
      aria-label={ariaLabel}
      className="hcode-select-popup"
      data-side={position.side}
      id={listboxId}
      onKeyDown={handleKeyboard}
      ref={popupRef}
      role="listbox"
      style={{
        left: position.left,
        maxHeight: position.maxHeight,
        top: position.top,
        width: position.width,
      }}
      tabIndex={-1}
    >
      {searchable ? (
        <label className="hcode-select-search">
          <Search aria-hidden="true" size={14} />
          <input
            aria-label={searchPlaceholder}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyboard}
            placeholder={searchPlaceholder}
            ref={searchRef}
            value={query}
          />
          {query ? (
            <button aria-label="清除搜索" onClick={() => setQuery("")} type="button">
              <X size={13} />
            </button>
          ) : null}
        </label>
      ) : null}
      <div className="hcode-select-options">
        {groupedOptions.map(([group, groupOptions]) => (
          <div className="hcode-select-group" key={group || "default"} role="group" aria-label={group || undefined}>
            {group ? <div className="hcode-select-group-label">{group}</div> : null}
            {groupOptions.map((option) => {
              const index = filteredOptions.indexOf(option);
              const optionId = `${listboxId}-option-${index}`;
              const isSelected = option.value === value;
              const isActive = index === activeIndex;
              return (
                <button
                  aria-selected={isSelected}
                  className="hcode-select-option"
                  data-active={isActive || undefined}
                  data-selected={isSelected || undefined}
                  disabled={option.disabled}
                  id={optionId}
                  key={option.value}
                  onClick={() => commit(option)}
                  onMouseEnter={() => !option.disabled && setActiveIndex(index)}
                  role="option"
                  type="button"
                >
                  {option.icon ? <span className="hcode-select-option-icon">{option.icon}</span> : null}
                  <span className="hcode-select-option-copy">
                    <strong>{option.label}</strong>
                    {option.description ? <small>{option.description}</small> : null}
                  </span>
                  {option.badge ? <span className="hcode-select-option-badge">{option.badge}</span> : null}
                  <Check aria-hidden="true" className="hcode-select-option-check" size={15} />
                </button>
              );
            })}
          </div>
        ))}
        {!filteredOptions.length ? <div className="hcode-select-empty">{emptyLabel}</div> : null}
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <div className={clsx("hcode-select", `hcode-select-${size}`, `hcode-select-${variant}`, className)}>
      {name ? <input name={name} type="hidden" value={value} /> : null}
      <button
        aria-controls={open ? listboxId : undefined}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className="hcode-select-trigger"
        disabled={disabled}
        id={controlId}
        onClick={() => open ? close() : openSelect()}
        onKeyDown={(event) => {
          if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
            event.preventDefault();
            if (!open) openSelect();
            else handleKeyboard(event);
          }
          if (event.key === "Escape" && open) handleKeyboard(event);
        }}
        ref={triggerRef}
        type="button"
      >
        {selected?.icon ? <span className="hcode-select-trigger-icon">{selected.icon}</span> : null}
        <span className="hcode-select-trigger-copy">
          <strong>{selected?.label ?? placeholder}</strong>
          {selected?.description && variant !== "toolbar" ? <small>{selected.description}</small> : null}
        </span>
        {selected?.badge ? <span className="hcode-select-trigger-badge">{selected.badge}</span> : null}
        <ChevronDown aria-hidden="true" className="hcode-select-chevron" size={15} />
      </button>
      {popup}
    </div>
  );
}
