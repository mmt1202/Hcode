import type {
  AppGalleryCapability,
  AppGalleryReport,
  AppGalleryReportVerdict,
} from './types';

const VERDICT_LABEL: Record<AppGalleryReportVerdict, string> = {
  ready: '可以提交',
  needsReview: '需要复核',
  blocked: '阻止发布',
  incomplete: '检查不完整',
};

function formatBytes(value?: number) {
  if (value == null) return '未提供';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

interface ReleaseOverviewProps {
  report: AppGalleryReport;
  scanning: boolean;
  rescanCapability: AppGalleryCapability;
  exportCapability: AppGalleryCapability;
  onRescan(): void;
  onExport(): void;
}

export function ReleaseOverview({
  report,
  scanning,
  rescanCapability,
  exportCapability,
  onRescan,
  onExport,
}: ReleaseOverviewProps) {
  const packageInfo = report.package;
  const version = report.version;

  return (
    <section className={`ag-release-overview ${report.verdict}`}>
      <div className="ag-verdict-orbit" aria-hidden="true">
        <span>{report.summary.blockers + report.summary.errors}</span>
        <i /><i /><i />
      </div>
      <div className="ag-release-copy">
        <span className="ag-kicker">RELEASE VERDICT</span>
        <h2>{VERDICT_LABEL[report.verdict]}</h2>
        <p>{report.projectName} · 扫描于 {new Date(report.generatedAt).toLocaleString()}</p>
        <div className="ag-release-metrics">
          <span><b>{report.summary.passed}</b>通过</span>
          <span className="warning"><b>{report.summary.warnings}</b>警告</span>
          <span className="error"><b>{report.summary.errors}</b>错误</span>
          <span className="blocker"><b>{report.summary.blockers}</b>阻断</span>
          <span><b>{report.summary.notChecked}</b>未检查</span>
        </div>
      </div>
      <dl className="ag-artifact-facts">
        <div><dt>包体</dt><dd title={packageInfo.artifactPath}>{packageInfo.artifactName ?? '未提供'}</dd></div>
        <div><dt>大小</dt><dd>{formatBytes(packageInfo.sizeBytes)}</dd></div>
        <div><dt>Bundle Name</dt><dd>{packageInfo.bundleName ?? '未提供'}</dd></div>
        <div><dt>版本</dt><dd>{version.versionName ?? '—'}{version.versionCode != null ? ` (${version.versionCode})` : ''}</dd></div>
        <div><dt>签名</dt><dd className={packageInfo.signatureStatus}>{packageInfo.signatureStatus}</dd></div>
        <div><dt>目标 SDK</dt><dd>{version.targetSdkVersion ?? '未提供'}</dd></div>
      </dl>
      <div className="ag-release-actions">
        <button type="button" className="ag-button subtle" disabled={!exportCapability.available} title={exportCapability.reason} onClick={onExport}>导出发布清单</button>
        <button type="button" className="ag-button primary" disabled={scanning || !rescanCapability.available} title={rescanCapability.reason} onClick={onRescan}>{scanning ? '复检中…' : '重新检查'}</button>
      </div>
    </section>
  );
}

export { VERDICT_LABEL };

