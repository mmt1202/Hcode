import { useMemo, useState } from 'react';
import type { WorkspaceFileNode, WorkspaceToolsController, WorkspaceToolsState } from './types';

interface FileTreeProps {
  state: WorkspaceToolsState;
  controller: WorkspaceToolsController;
}

function FileGlyph({ node, expanded }: { node: WorkspaceFileNode; expanded: boolean }) {
  if (node.kind === 'directory') return <span aria-hidden>{expanded ? '⌄' : '›'}</span>;
  return <span className="workspace-tools__file-dot" data-change={node.changeKind} aria-hidden />;
}

export function FileTree({ state, controller }: FileTreeProps) {
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleFiles = useMemo(() => {
    if (!normalizedQuery) return state.files;
    const filter = (nodes: WorkspaceFileNode[]): WorkspaceFileNode[] => nodes.flatMap((node) => {
      const children = node.children ? filter(node.children) : [];
      return node.name.toLocaleLowerCase().includes(normalizedQuery) || children.length
        ? [{ ...node, children }]
        : [];
    });
    return filter(state.files);
  }, [normalizedQuery, state.files]);

  const renderNodes = (nodes: WorkspaceFileNode[], depth = 0) => nodes.map((node) => {
    const expanded = normalizedQuery.length > 0 || state.expandedPaths.has(node.path);
    const selected = node.path === state.selectedPath;
    return (
      <div key={node.path}>
        <button
          type="button"
          className="workspace-tools__tree-row"
          data-selected={selected || undefined}
          style={{ paddingInlineStart: 10 + depth * 14 }}
          onClick={() => node.kind === 'directory'
            ? controller.toggleDirectory(node.path, !expanded)
            : controller.selectFile(node.path)}
          title={node.path}
        >
          <FileGlyph node={node} expanded={expanded} />
          <span className="workspace-tools__tree-name">{node.name}</span>
          {node.loading && <span className="workspace-tools__spinner" aria-label="加载中" />}
          {node.changeKind && <span className="workspace-tools__change-code">{node.changeKind[0].toUpperCase()}</span>}
        </button>
        {node.kind === 'directory' && expanded && node.children && renderNodes(node.children, depth + 1)}
      </div>
    );
  });

  return (
    <section className="workspace-tools__section" aria-label="文件树">
      <div className="workspace-tools__toolbar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="筛选文件" aria-label="筛选文件" />
        {controller.refreshFiles && <button type="button" onClick={() => controller.refreshFiles?.()} title="刷新文件树">↻</button>}
      </div>
      <div className="workspace-tools__path" title={state.workspacePath ?? undefined}>{state.workspacePath ?? '未打开工作区'}</div>
      <div className="workspace-tools__scroll">
        {state.fileTreeStatus === 'loading' && state.files.length === 0 && <div className="workspace-tools__empty">正在读取文件…</div>}
        {state.fileTreeStatus === 'error' && <div className="workspace-tools__error">{state.fileTreeError ?? '文件树加载失败'}</div>}
        {visibleFiles.length > 0 ? renderNodes(visibleFiles) : state.fileTreeStatus !== 'loading' && <div className="workspace-tools__empty">{query ? '没有匹配文件' : '目录为空'}</div>}
      </div>
    </section>
  );
}
