import { useState } from 'react';
import type { AppGalleryExportFormat, AppGalleryExportResult } from './types';

interface ExportChecklistDialogProps {
  busy: boolean;
  result?: AppGalleryExportResult;
  error?: string;
  onCancel(): void;
  onExport(format: AppGalleryExportFormat): void;
}

export function ExportChecklistDialog({ busy, result, error, onCancel, onExport }: ExportChecklistDialogProps) {
  const [format, setFormat] = useState<AppGalleryExportFormat>('markdown');
  return (
    <div className="ag-dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <div className="ag-export-dialog" role="dialog" aria-modal="true" aria-labelledby="ag-export-title" onMouseDown={(event) => event.stopPropagation()}>
        <header><div><span className="ag-kicker">RELEASE ARTIFACT</span><h2 id="ag-export-title">导出发布清单</h2></div><button type="button" aria-label="关闭" onClick={onCancel}>×</button></header>
        <p>导出内容由 Runtime 根据当前扫描报告生成，界面不会补充或伪造检查结果。</p>
        <div className="ag-format-grid">
          {(['markdown', 'json', 'csv'] as AppGalleryExportFormat[]).map((value) => <button type="button" key={value} data-active={format === value || undefined} onClick={() => setFormat(value)}><strong>{value.toUpperCase()}</strong><span>{value === 'markdown' ? '适合审核与归档' : value === 'json' ? '适合自动化流水线' : '适合表格处理'}</span></button>)}
        </div>
        {error && <div className="ag-export-error"><strong>导出失败</strong><span>{error}</span></div>}
        {result && <div className="ag-export-success"><strong>清单已生成</strong><code>{result.path ?? `${result.format.toUpperCase()} 内容已由 Runtime 返回`}</code></div>}
        <footer><button type="button" className="ag-button subtle" onClick={onCancel}>{result ? '完成' : '取消'}</button><button type="button" className="ag-button primary" disabled={busy} onClick={() => onExport(format)}>{busy ? '生成中…' : '导出'}</button></footer>
      </div>
    </div>
  );
}

