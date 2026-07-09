import { useState, useCallback } from 'react';
import { useAppStore } from '@/stores/appStore';
import { useAppServer } from '@/services/app-server/AppServerContext';
import type { Thread } from '@generated/app-server/v2/Thread';

function ThreadListItem({
  thread,
  isActive,
  onSelect,
  onArchive,
  onDelete,
  onRename,
}: {
  thread: Thread;
  isActive: boolean;
  onSelect: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onRename: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div
      onClick={onSelect}
      onContextMenu={(e) => { e.preventDefault(); setMenuOpen((v) => !v); }}
      style={{
        padding: '6px 10px',
        cursor: 'pointer',
        borderRadius: 'var(--radius-sm)',
        background: isActive ? 'var(--bg-tertiary)' : 'transparent',
        border: isActive ? '1px solid var(--border-color)' : '1px solid transparent',
        position: 'relative',
        marginBottom: 2,
      }}
    >
      <div className="truncate" style={{ fontSize: 13, color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
        {thread.name ?? thread.preview ?? thread.id.slice(0, 12)}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
        {new Date(thread.updatedAt * 1000).toLocaleDateString('zh-CN')}
      </div>

      {menuOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            zIndex: 100,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-sm)',
            minWidth: 120,
            boxShadow: '0 4px 12px rgba(0,0,0,.4)',
            padding: 4,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {[
            { label: '重命名', action: () => { setMenuOpen(false); onRename(); } },
            { label: '归档', action: () => { setMenuOpen(false); onArchive(); } },
            { label: '删除', action: () => { setMenuOpen(false); onDelete(); }, danger: true },
          ].map((item) => (
            <div
              key={item.label}
              onClick={item.action}
              style={{
                padding: '5px 10px',
                fontSize: 12,
                cursor: 'pointer',
                borderRadius: 3,
                color: item.danger ? 'var(--error)' : 'var(--text-primary)',
              }}
            >
              {item.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SideRail() {
  const { methods } = useAppServer();
  const threads = useAppStore((s) => s.threads);
  const activeThreadId = useAppStore((s) => s.activeThreadId);
  const setActiveThread = useAppStore((s) => s.setActiveThread);
  const setActivePanel = useAppStore((s) => s.setActivePanel);
  const activeSideRail = useAppStore((s) => s.activeSideRail);
  const setActiveSideRail = useAppStore((s) => s.setActiveSideRail);

  const sortedThreads = Array.from(threads.values()).sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );

  const handleNewThread = useCallback(async () => {
    if (!methods) return;
    try {
      const resp = await methods.threadStart({ cwd: undefined });
      setActiveThread(resp.thread.id);
      setActivePanel('chat');
    } catch (err) {
      console.error('[SideRail] new thread error:', err);
    }
  }, [methods, setActiveThread, setActivePanel]);

  const handleArchive = useCallback(async (threadId: string) => {
    if (!methods) return;
    try {
      await methods.threadArchive({ threadId });
    } catch (err) {
      console.error('[SideRail] archive error:', err);
    }
  }, [methods]);

  const handleDelete = useCallback(async (threadId: string) => {
    if (!methods) return;
    if (!confirm('确认删除此线程？')) return;
    try {
      await methods.threadDelete({ threadId });
    } catch (err) {
      console.error('[SideRail] delete error:', err);
    }
  }, [methods]);

  const handleRename = useCallback(async (threadId: string) => {
    if (!methods) return;
    const name = prompt('新名称:');
    if (!name) return;
    try {
      await methods.threadSetName({ threadId, name });
    } catch (err) {
      console.error('[SideRail] rename error:', err);
    }
  }, [methods]);

  const RAIL_ICONS = [
    { id: 'threads' as const, label: '对话', icon: '💬' },
    { id: 'search' as const, label: '搜索', icon: '🔍' },
    { id: 'plugins' as const, label: '插件', icon: '🧩' },
    { id: 'settings' as const, label: '设置', icon: '⚙️' },
  ];

  return (
    <div style={{
      width: 'var(--sidebar-width, 240px)',
      display: 'flex',
      flexDirection: 'column',
      borderRight: '1px solid var(--border-color)',
      background: 'var(--bg-secondary)',
      flexShrink: 0,
    }}>
      {/* Rail icon tabs */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid var(--border-color)',
        padding: '4px 6px',
        gap: 2,
      }}>
        {RAIL_ICONS.map((ri) => (
          <button
            key={ri.id}
            title={ri.label}
            className={`btn btn-ghost btn-sm ${activeSideRail === ri.id ? 'active' : ''}`}
            style={{
              flex: 1,
              justifyContent: 'center',
              background: activeSideRail === ri.id ? 'var(--bg-tertiary)' : undefined,
            }}
            onClick={() => {
              setActiveSideRail(ri.id);
              if (ri.id === 'settings') setActivePanel('settings');
              else setActivePanel('chat');
            }}
          >
            {ri.icon}
          </button>
        ))}
      </div>

      {/* New thread button */}
      {activeSideRail === 'threads' && (
        <div style={{ padding: '8px 8px 4px' }}>
          <button
            className="btn btn-primary w-full"
            style={{ justifyContent: 'center', fontSize: 12 }}
            onClick={() => void handleNewThread()}
          >
            + 新建对话
          </button>
        </div>
      )}

      {/* Thread list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 8px' }}>
        {activeSideRail === 'threads' && (
          <>
            {sortedThreads.length === 0 ? (
              <div style={{ padding: 12, color: 'var(--text-muted)', fontSize: 12, textAlign: 'center' }}>
                暂无对话
              </div>
            ) : (
              sortedThreads.map((thread) => (
                <ThreadListItem
                  key={thread.id}
                  thread={thread}
                  isActive={thread.id === activeThreadId}
                  onSelect={() => {
                    setActiveThread(thread.id);
                    setActivePanel('chat');
                  }}
                  onArchive={() => void handleArchive(thread.id)}
                  onDelete={() => void handleDelete(thread.id)}
                  onRename={() => void handleRename(thread.id)}
                />
              ))
            )}
          </>
        )}

        {activeSideRail === 'search' && (
          <div style={{ padding: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            <div className="badge badge-warning" style={{ marginBottom: 8 }}>待接入后端</div>
            <p>线程搜索功能即将上线</p>
          </div>
        )}

        {activeSideRail === 'plugins' && (
          <div style={{ padding: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            <div className="badge badge-warning" style={{ marginBottom: 8 }}>待接入后端</div>
            <p>插件管理功能即将上线</p>
          </div>
        )}
      </div>
    </div>
  );
}
