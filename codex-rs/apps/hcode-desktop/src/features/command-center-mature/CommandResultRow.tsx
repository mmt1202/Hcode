import type { CommandCenterItem } from './types';

const fallbackIcons: Record<CommandCenterItem['category'], string> = {
  command: '⌘', project: '▱', task: '◷', file: '⌑', skill: '✦', extension: '⌁', setting: '⚙', harmony: '◇',
};

interface Props {
  item: CommandCenterItem;
  active: boolean;
  index: number;
  onSelect(): void;
  onHover(): void;
}

export function CommandResultRow({ item, active, index, onSelect, onHover }: Props) {
  const unavailable = item.disabled || Boolean(item.unavailableReason);
  return <button
    id={`command-center-result-${index}`}
    type="button"
    role="option"
    aria-selected={active}
    aria-disabled={unavailable}
    className={`command-result ${active ? 'active' : ''} ${unavailable ? 'unavailable' : ''}`}
    onMouseMove={onHover}
    onClick={onSelect}
  >
    <span className={`command-result-icon ${item.category}`} aria-hidden="true">{item.icon ?? fallbackIcons[item.category]}</span>
    <span className="command-result-copy">
      <span className="command-result-title">{item.title}{item.badge && <em>{item.badge}</em>}</span>
      {(item.subtitle || item.description || item.unavailableReason) && <span className="command-result-meta">
        {item.unavailableReason ?? item.subtitle ?? item.description}
      </span>}
    </span>
    {item.shortcut && <span className="command-shortcut" aria-label={`快捷键 ${item.shortcut.join(' + ')}`}>
      {item.shortcut.map((key) => <kbd key={key}>{key}</kbd>)}
    </span>}
    <span className="command-enter" aria-hidden="true">↵</span>
  </button>;
}

