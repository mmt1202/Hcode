import { formatShortcutComboParts, type ShortcutCombo, type ShortcutPlatform } from "./keyboardShortcuts";

export function ShortcutComboDisplay({ combo, platform, className = "" }: {
  combo: ShortcutCombo;
  platform?: ShortcutPlatform;
  className?: string;
}) {
  return (
    <span className={`shortcut-combo-display ${className}`.trim()} aria-label={formatShortcutComboParts(combo, platform).join("+")}>
      {formatShortcutComboParts(combo, platform).map((part, index) => <kbd key={`${part}:${index}`}>{part}</kbd>)}
    </span>
  );
}
