import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryRail } from './CategoryRail';
import { CheckInspector } from './CheckInspector';
import { ExportChecklistDialog } from './ExportChecklistDialog';
import { ReleaseOverview } from './ReleaseOverview';
import { StoreAssetsPanel } from './StoreAssetsPanel';
import type {
  AppGalleryCapabilities,
  AppGalleryCenterProps,
  AppGalleryCheckCategory,
  AppGalleryExportFormat,
  AppGalleryExportResult,
  AppGalleryIssueRecord,
  AppGalleryReport,
  AppGallerySnapshot,
} from './types';
import './appgallery-mature.css';

const unavailable = { available: false, reason: '当前 Runtime 未提供此能力' };
const EMPTY_CAPABILITIES: AppGalleryCapabilities = {
  load: unavailable,
  scan: unavailable,
  rescan: unavailable,
  exportChecklist: unavailable,
  openLocation: unavailable,
  startFix: unavailable,
};

export default function AppGalleryCenter({ controller, workspaceRoot, onClose }: AppGalleryCenterProps) {
  const [snapshot, setSnapshot] = useState<AppGallerySnapshot>();
  const [selectedCategory, setSelectedCategory] = useState<AppGalleryCheckCategory>();
  const [selectedIssueId, setSelectedIssueId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [fixingIssueId, setFixingIssueId] = useState<string>();
  const [error, setError] = useState<string>();
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState<string>();
  const [exportResult, setExportResult] = useState<AppGalleryExportResult>();
  const loadSequence = useRef(0);
  const capabilities = snapshot?.capabilities ?? EMPTY_CAPABILITIES;
  const report = snapshot?.report;
  const missingImplementation = { available: false, reason: '客户端尚未接入对应 Runtime 方法' };
  const scanCapability = controller.scan ? capabilities.scan : missingImplementation;
  const rescanCapability = controller.rescan
    ? capabilities.rescan
    : controller.scan
      ? capabilities.scan
      : missingImplementation;
  const exportCapability = controller.exportChecklist ? capabilities.exportChecklist : missingImplementation;
  const openLocationCapability = controller.openLocation ? capabilities.openLocation : missingImplementation;
  const fixCapability = controller.startFix ? capabilities.startFix : missingImplementation;

  const acceptReport = useCallback((next: AppGalleryReport) => {
    setSnapshot((current) => ({
      workspaceRoot: next.workspaceRoot,
      capabilities: current?.capabilities ?? EMPTY_CAPABILITIES,
      refreshedAt: current?.refreshedAt ?? next.generatedAt,
      report: next,
    }));
    setSelectedCategory((current) => current && next.categories.some((item) => item.category === current) ? current : next.categories[0]?.category);
    setSelectedIssueId((current) => current && next.issues.some((item) => item.id === current) ? current : undefined);
  }, []);

  const load = useCallback(async (root: string, signal?: AbortSignal) => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError(undefined);
    try {
      const next = await controller.load(root, signal);
      if (signal?.aborted || sequence !== loadSequence.current) return;
      setSnapshot(next);
      setSelectedCategory((current) => current && next.report?.categories.some((item) => item.category === current) ? current : next.report?.categories[0]?.category);
      setSelectedIssueId(undefined);
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (!signal?.aborted && sequence === loadSequence.current) setLoading(false);
    }
  }, [controller]);

  useEffect(() => {
    setSnapshot(undefined);
    setSelectedCategory(undefined);
    setSelectedIssueId(undefined);
    if (!workspaceRoot) return;
    const abort = new AbortController();
    void load(workspaceRoot, abort.signal);
    return () => abort.abort();
  }, [load, workspaceRoot]);

  const scan = async (rescan: boolean) => {
    if (!workspaceRoot) return;
    const action = rescan && report && controller.rescan ? () => controller.rescan!(report.id) : controller.scan ? () => controller.scan!(workspaceRoot) : undefined;
    if (!action) return;
    setScanning(true);
    setError(undefined);
    try { acceptReport(await action()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setScanning(false); }
  };

  const exportChecklist = async (format: AppGalleryExportFormat) => {
    if (!report || !controller.exportChecklist) return;
    setExportBusy(true);
    setExportError(undefined);
    setExportResult(undefined);
    try { setExportResult(await controller.exportChecklist(report.id, format)); }
    catch (reason) { setExportError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setExportBusy(false); }
  };

  const openIssueLocation = (issue: AppGalleryIssueRecord) => {
    if (!issue.location || !controller.openLocation) return;
    controller.openLocation(issue.location).catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)));
  };

  const startFix = async (issue: AppGalleryIssueRecord) => {
    if (!report || !controller.startFix) return;
    setFixingIssueId(issue.id);
    setError(undefined);
    try { await controller.startFix(report.id, issue.id); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setFixingIssueId(undefined); }
  };

  const categoryResult = useMemo(() => report?.categories.find((item) => item.category === selectedCategory), [report, selectedCategory]);
  const workspaceParts = workspaceRoot?.split(/[\\/]/).filter(Boolean) ?? [];
  const projectLabel = report?.projectName ?? workspaceParts[workspaceParts.length - 1] ?? '未选择项目';

  return (
    <section className="appgallery-mature">
      <header className="ag-topbar">
        <div className="ag-brand"><div className="ag-brand-mark"><span>AG</span></div><div><span className="ag-kicker">HARMONYOS DISTRIBUTION</span><h1>AppGallery 发布检查</h1></div></div>
        <div className="ag-top-actions"><span className="ag-project-label" title={workspaceRoot ?? undefined}>{projectLabel}</span>{report?.scannerVersion && <span className="ag-scanner-version">scanner {report.scannerVersion}</span>}<button type="button" className="ag-button subtle" disabled={!workspaceRoot || loading || !capabilities.load.available} title={capabilities.load.reason} onClick={() => workspaceRoot && void load(workspaceRoot)}>{loading ? '同步中…' : '刷新报告'}</button>{onClose && <button type="button" className="ag-close" aria-label="关闭" onClick={onClose}>×</button>}</div>
      </header>
      {error && <div className="ag-global-error" role="alert"><b>!</b><div><strong>Runtime 操作失败</strong><p>{error}</p></div><button type="button" onClick={() => setError(undefined)}>关闭</button></div>}
      {!workspaceRoot ? <div className="ag-empty workspace"><div className="ag-empty-scan"><i /><i /><span /></div><strong>选择 HarmonyOS 项目</strong><p>发布检查必须由 Runtime 在真实项目工作目录中执行。</p></div> : loading && !snapshot ? <div className="ag-empty workspace"><div className="ag-empty-scan loading"><i /><i /><span /></div><strong>正在读取发布报告…</strong><p>不会使用静态清单代替扫描结果。</p></div> : !capabilities.load.available ? <div className="ag-unavailable-page"><span>UNAVAILABLE</span><h2>当前 Runtime 不支持 AppGallery 检查</h2><p>{capabilities.load.reason ?? '等待 AppGallery 扫描 API 接入后，这里将显示真实发布检查结果。'}</p></div> : !report ? <div className="ag-empty workspace"><div className="ag-empty-scan"><i /><i /><span /></div><strong>尚未生成发布检查报告</strong><p>扫描会分析真实包体、签名、权限、资源、版本、兼容性与合规状态。</p><button type="button" className="ag-button primary large" disabled={scanning || !scanCapability.available} title={scanCapability.reason} onClick={() => void scan(false)}>{scanning ? '检查中…' : '开始真实检查'}</button>{!scanCapability.available && <small>{scanCapability.reason}</small>}</div> : <>
        <ReleaseOverview report={report} scanning={scanning} rescanCapability={rescanCapability} exportCapability={exportCapability} onRescan={() => void scan(true)} onExport={() => { setExportResult(undefined); setExportError(undefined); setExportOpen(true); }} />
        <div className="ag-main-layout">
          <CategoryRail categories={report.categories} issues={report.issues} selected={selectedCategory} onSelect={(category) => { setSelectedCategory(category); setSelectedIssueId(undefined); }} />
          <CheckInspector category={selectedCategory} categoryResult={categoryResult} issues={report.issues} selectedIssueId={selectedIssueId} fixingIssueId={fixingIssueId} openCapability={openLocationCapability} fixCapability={fixCapability} onSelectIssue={setSelectedIssueId} onOpenLocation={openIssueLocation} onStartFix={(issue) => void startFix(issue)} />
          <StoreAssetsPanel assets={report.assets} />
        </div>
      </>}
      {exportOpen && report && <ExportChecklistDialog busy={exportBusy} result={exportResult} error={exportError} onCancel={() => setExportOpen(false)} onExport={(format) => void exportChecklist(format)} />}
    </section>
  );
}
