import { useState } from 'react';
import type {
  CollaborationActivityRecord,
  CollaborationCapability,
} from './types';

const ACTIVITY_LABEL: Record<CollaborationActivityRecord['type'], string> = {
  comment: '评论',
  taskStatus: '状态',
  taskHandoff: '转交',
  memberRole: '角色',
  projectShared: '共享',
  system: '系统',
};

function formatTimestamp(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);
}

interface TaskActivityProps {
  items: CollaborationActivityRecord[];
  loading: boolean;
  loadingMore: boolean;
  nextCursor?: string;
  readCapability: CollaborationCapability;
  commentCapability: CollaborationCapability;
  posting: boolean;
  onLoadMore(): void;
  onComment(body: string): Promise<boolean>;
}

export function TaskActivity({
  items,
  loading,
  loadingMore,
  nextCursor,
  readCapability,
  commentCapability,
  posting,
  onLoadMore,
  onComment,
}: TaskActivityProps) {
  const [comment, setComment] = useState('');
  const submit = async () => {
    const body = comment.trim();
    if (!body) return;
    if (await onComment(body)) setComment('');
  };

  return (
    <section className="collab-activity">
      <div className="collab-activity-heading">
        <div><span className="collab-kicker">ACTIVITY</span><h3>评论与活动</h3></div>
        <span>{items.length}</span>
      </div>
      {!readCapability.available && (
        <div className="collab-unavailable">
          <strong>活动流不可用</strong>
          <p>{readCapability.reason ?? '当前 Runtime 未提供协作活动流。'}</p>
        </div>
      )}
      {readCapability.available && (
        <div className="collab-activity-feed" aria-live="polite">
          {items.map((item) => (
            <article key={item.id} className={`collab-activity-item ${item.type}`}>
              <div className="collab-activity-avatar">
                {item.actor?.avatarUrl ? <img src={item.actor.avatarUrl} alt="" /> : item.actor?.displayName.slice(0, 2).toUpperCase() ?? 'H'}
              </div>
              <div>
                <header>
                  <strong>{item.actor?.displayName ?? 'HCode Runtime'}</strong>
                  <span>{ACTIVITY_LABEL[item.type]}</span>
                  <time>{formatTimestamp(item.createdAt)}</time>
                </header>
                <p>{item.body}</p>
                {item.metadata && <dl>{Object.entries(item.metadata).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}
              </div>
            </article>
          ))}
          {!loading && items.length === 0 && <div className="collab-empty compact"><span>···</span><strong>暂无活动</strong><p>Runtime 返回的评论和任务变更会显示在这里。</p></div>}
          {loading && <div className="collab-loading-lines"><i /><i /><i /></div>}
          {nextCursor && <button className="collab-load-more" type="button" disabled={loadingMore} onClick={onLoadMore}>{loadingMore ? '读取中…' : '加载更早活动'}</button>}
        </div>
      )}
      <div className="collab-comment-box">
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder={commentCapability.available ? '留下评论，@成员或说明转交背景…' : '当前 Runtime 不支持评论'}
          disabled={!commentCapability.available || posting}
          rows={3}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <footer>
          <span>{commentCapability.available ? 'Ctrl/⌘ + Enter 发送' : commentCapability.reason}</span>
          <button type="button" disabled={!comment.trim() || !commentCapability.available || posting} onClick={() => void submit()}>{posting ? '发送中…' : '发送评论'}</button>
        </footer>
      </div>
    </section>
  );
}

