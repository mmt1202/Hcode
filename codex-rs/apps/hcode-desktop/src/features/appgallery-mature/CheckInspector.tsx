import { useMemo, useState } from 'react';
import { CATEGORY_META } from './CategoryRail';
import type {
  AppGalleryCapability,
  AppGalleryCategoryResult,
  AppGalleryCheckCategory,
  AppGalleryIssueRecord,
  AppGalleryIssueSeverity,
} from './types';

const SEVERITY_LABEL: Record<AppGalleryIssueSeverity, string> = {
  blocker: '阻断',
  error: '错误',
  warning: '警告',
  info: '提示',
};

interface CheckInspectorProps {
  category?: AppGalleryCheckCategory;
  categoryResult?: AppGalleryCategoryResult;
  issues: AppGalleryIssueRecord[];
  selectedIssueId?: string;
  fixingIssueId?: string;
  openCapability: AppGalleryCapability;
  fixCapability: AppGalleryCapability;
  onSelectIssue(issueId: string): void;
  onOpenLocation(issue: AppGalleryIssueRecord): void;
  onStartFix(issue: AppGalleryIssueRecord): void;
}

export function CheckInspector({
  category,
  categoryResult,
  issues,
  selectedIssueId,
  fixingIssueId,
  openCapability,
  fixCapability,
  onSelectIssue,
  onOpenLocation,
  onStartFix,
}: CheckInspectorProps) {
  const [severity, setSeverity] = useState<AppGalleryIssueSeverity | 'all'>('all');
  const visibleIssues = useMemo(
    () => issues.filter((issue) => (!category || issue.category === category) && (severity === 'all' || issue.severity === severity)),
    [category, issues, severity],
  );
  const selectedIssue = issues.find((issue) => issue.id === selectedIssueId && (!category || issue.category === category));

  if (!category || !categoryResult) {
    return <main className="ag-check-inspector"><div className="ag-empty"><span>◇</span><strong>选择检查分类</strong><p>查看 Runtime 返回的检查证据和修复建议。</p></div></main>;
  }

  return (
    <main className="ag-check-inspector">
      <header className="ag-inspector-heading">
        <div><span className="ag-kicker">{CATEGORY_META[category].index} / CATEGORY</span><h2>{CATEGORY_META[category].label}</h2><p>{categoryResult.summary ?? CATEGORY_META[category].description}</p></div>
        <span className={`ag-status-seal ${categoryResult.status}`}><i />{categoryResult.status}</span>
      </header>
      <section className="ag-check-table">
        <div className="ag-section-heading"><h3>检查项</h3><span>{categoryResult.checks.length}</span></div>
        {categoryResult.checks.map((check) => (
          <article key={check.id} className="ag-check-row">
            <i className={check.status} />
            <div><strong>{check.title}</strong><p>{check.summary ?? check.source ?? 'Runtime 未提供检查说明'}</p></div>
            <span className={check.status}>{check.status}</span>
            {(check.observedValue || check.expectedValue) && <dl><div><dt>检测值</dt><dd>{check.observedValue ?? '—'}</dd></div><div><dt>预期</dt><dd>{check.expectedValue ?? '—'}</dd></div></dl>}
          </article>
        ))}
        {categoryResult.checks.length === 0 && <div className="ag-inline-empty">Runtime 没有返回该分类的检查项。</div>}
      </section>
      <section className="ag-issues-section">
        <div className="ag-section-heading"><h3>问题与建议</h3><select value={severity} onChange={(event) => setSeverity(event.target.value as typeof severity)}><option value="all">全部级别</option><option value="blocker">阻断</option><option value="error">错误</option><option value="warning">警告</option><option value="info">提示</option></select></div>
        <div className="ag-issues-layout">
          <div className="ag-issue-list">
            {visibleIssues.map((issue) => (
              <button type="button" key={issue.id} data-active={selectedIssueId === issue.id || undefined} onClick={() => onSelectIssue(issue.id)}>
                <span className={`ag-severity ${issue.severity}`}>{SEVERITY_LABEL[issue.severity]}</span>
                <strong>{issue.title}</strong>
                <small>{issue.ruleId ?? issue.location?.path ?? CATEGORY_META[issue.category].label}</small>
              </button>
            ))}
            {visibleIssues.length === 0 && <div className="ag-empty compact"><span>✓</span><strong>没有匹配的问题</strong><p>这里只展示扫描器实际返回的结果。</p></div>}
          </div>
          {selectedIssue ? <article className="ag-issue-detail">
            <header><span className={`ag-severity ${selectedIssue.severity}`}>{SEVERITY_LABEL[selectedIssue.severity]}</span>{selectedIssue.ruleId && <code>{selectedIssue.ruleId}</code>}</header>
            <h3>{selectedIssue.title}</h3>
            <p>{selectedIssue.description}</p>
            {selectedIssue.evidence && <section><span className="ag-kicker">EVIDENCE</span><pre>{selectedIssue.evidence}</pre></section>}
            {selectedIssue.suggestion && <section className="ag-fix-note"><span className="ag-kicker">RECOMMENDED FIX</span><p>{selectedIssue.suggestion}</p></section>}
            {selectedIssue.location && <button type="button" className="ag-location" disabled={!openCapability.available} title={openCapability.reason} onClick={() => onOpenLocation(selectedIssue)}><span>文件位置</span><code>{selectedIssue.location.path}{selectedIssue.location.line ? `:${selectedIssue.location.line}` : ''}</code></button>}
            <footer>
              {selectedIssue.documentationUrl && <a href={selectedIssue.documentationUrl} target="_blank" rel="noreferrer">查看规则文档 ↗</a>}
              {selectedIssue.fixAvailable && <button type="button" className="ag-button primary" disabled={!fixCapability.available || fixingIssueId === selectedIssue.id} title={fixCapability.reason} onClick={() => onStartFix(selectedIssue)}>{fixingIssueId === selectedIssue.id ? '正在创建修复任务…' : '交给 HCode 修复'}</button>}
            </footer>
          </article> : <div className="ag-issue-placeholder">选择一个问题查看证据和修复建议</div>}
        </div>
      </section>
    </main>
  );
}

export { SEVERITY_LABEL };

