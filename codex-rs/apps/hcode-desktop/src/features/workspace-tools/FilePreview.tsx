import { useMemo } from 'react';
import type { FilePreviewState, WorkspaceToolsController } from './types';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
const markdownHtml = (source: string) => source.split(/\r?\n/).map((line) => {
  if (line.startsWith('### ')) return `<h3>${escapeHtml(line.slice(4))}</h3>`;
  if (line.startsWith('## ')) return `<h2>${escapeHtml(line.slice(3))}</h2>`;
  if (line.startsWith('# ')) return `<h1>${escapeHtml(line.slice(2))}</h1>`;
  return line ? `<p>${escapeHtml(line)}</p>` : '<br>';
}).join('');

export function FilePreview({ preview, controller }: { preview: FilePreviewState; controller: WorkspaceToolsController }) {
  const renderedMarkdown = useMemo(() => preview.kind === 'markdown' ? markdownHtml(preview.content ?? '') : '', [preview.content, preview.kind]);
  return <section className="workspace-tools__section">
    <div className="workspace-tools__preview-bar">
      <div><strong title={preview.path ?? undefined}>{preview.path?.split(/[\\/]/).pop() ?? '文件预览'}</strong>{preview.status === 'stale' && <span className="workspace-tools__badge">已过期</span>}<small>{preview.path ?? '选择文件以预览'}</small></div>
      {controller.refreshPreview && <button type="button" onClick={() => controller.refreshPreview?.()} title="重新加载">↻</button>}
      {controller.openPreviewExternal && <button type="button" onClick={() => controller.openPreviewExternal?.()} title="外部打开">↗</button>}
    </div>
    <div className="workspace-tools__scroll workspace-tools__preview">
      {preview.status === 'loading' && <div className="workspace-tools__empty">正在加载真实文件内容…</div>}
      {preview.status === 'error' && <div className="workspace-tools__error">{preview.error ?? '预览失败'}</div>}
      {(preview.status === 'idle' || !preview.path) && <div className="workspace-tools__empty">从文件树或变更中选择文件</div>}
      {preview.status !== 'loading' && preview.path && preview.kind === 'text' && <pre><code>{preview.content}</code></pre>}
      {preview.status !== 'loading' && preview.path && preview.kind === 'markdown' && <article className="workspace-tools__markdown" dangerouslySetInnerHTML={{ __html: renderedMarkdown }} />}
      {preview.status !== 'loading' && preview.path && preview.kind === 'html' && preview.resourceUrl && <iframe src={preview.resourceUrl} title={preview.path} sandbox="allow-forms allow-modals allow-popups allow-scripts" />}
      {preview.status !== 'loading' && preview.path && preview.kind === 'image' && preview.resourceUrl && <img src={preview.resourceUrl} alt={preview.path} />}
      {preview.status !== 'loading' && preview.path && preview.kind === 'pdf' && preview.resourceUrl && <iframe src={preview.resourceUrl} title={preview.path} />}
      {preview.status !== 'loading' && preview.path && preview.kind === 'binary' && <div className="workspace-tools__empty">此文件不支持内嵌预览{preview.size !== undefined ? ` · ${preview.size.toLocaleString()} bytes` : ''}</div>}
    </div>
  </section>;
}
