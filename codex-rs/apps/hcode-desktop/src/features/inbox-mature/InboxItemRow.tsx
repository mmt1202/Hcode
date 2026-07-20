import type { InboxItem } from './types';

const kindIcon: Record<InboxItem['kind'], string> = {
  approval: '✓',
  failedTask: '!',
  inputRequired: '?',
  completed: '↗',
};

const kindLabel: Record<InboxItem['kind'], string> = {
  approval: '等待审批',
  failedTask: '任务失败',
  inputRequired: '需要输入',
  completed: '任务完成',
};

function relativeTime(timestamp: number) {
  const elapsed = Date.now() - timestamp;
  if (elapsed < 60_000) return '刚刚';
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)} 分钟前`;
  if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)} 小时前`;
  return new Date(timestamp).toLocaleDateString();
}

interface InboxItemRowProps {
  item: InboxItem;
  selected: boolean;
  checked: boolean;
  onSelect(): void;
  onCheck(checked: boolean): void;
}

export function InboxItemRow({ item, selected, checked, onSelect, onCheck }: InboxItemRowProps) {
  return <article
    className={`inbox-row ${selected ? 'selected' : ''} ${item.state === 'unread' ? 'unread' : ''}`}
    onClick={onSelect}
  >
    <label className="inbox-check" onClick={(event) => event.stopPropagation()}>
      <input
        type="checkbox"
        checked={checked}
        aria-label={`选择 ${item.title}`}
        onChange={(event) => onCheck(event.target.checked)}
      />
      <span />
    </label>
    <span className={`inbox-kind-icon ${item.kind}`}>{kindIcon[item.kind]}</span>
    <div className="inbox-row-copy">
      <header>
        <span className={`inbox-kind-label ${item.kind}`}>{kindLabel[item.kind]}</span>
        <time dateTime={new Date(item.createdAt).toISOString()}>{relativeTime(item.createdAt)}</time>
      </header>
      <strong>{item.title}</strong>
      {item.summary && <p>{item.summary}</p>}
      <footer>
        {item.projectName && <span>{item.projectName}</span>}
        {item.taskTitle && <span>{item.taskTitle}</span>}
        {item.priority === 'urgent' && <em>紧急</em>}
      </footer>
    </div>
    {item.state === 'unread' && <i className="inbox-unread-dot" aria-label="未读" />}
  </article>;
}
