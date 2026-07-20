import { useEffect, useMemo, useState } from 'react';
import type { HcodeToolAction } from '@generated/app-server/v2/HcodeToolAction';
import { HarmonyToolCard, ResultBlock } from './HarmonyToolCard';
import type { HarmonyPreviewResource, HarmonyWorkbenchProps, HarmonyWorkbenchSection } from './types';
import './harmony-workbench.css';

const SECTIONS: Array<[HarmonyWorkbenchSection, string, string]> = [
  ['overview', '项目', '01'], ['toolchain', '构建', '02'], ['diagnostics', '诊断', '03'], ['devices', '设备', '04'],
  ['logs', '日志', '05'], ['docs', 'Docs', '06'], ['migration', '迁移', '07'], ['preview', '预览', '08'], ['appgallery', 'AppGallery', '09'],
];

function errorText(error: unknown) { return error instanceof Error ? error.message : String(error); }

export function HarmonyWorkbench({ controller, workspaceRoot, previewResources = [], initialSection = 'overview', className = '' }: HarmonyWorkbenchProps) {
  const [section, setSection] = useState(initialSection);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Awaited<ReturnType<typeof controller.analyzeProject>> | null>(null);
  const [tools, setTools] = useState<Awaited<ReturnType<typeof controller.detectTools>> | null>(null);
  const [output, setOutput] = useState<unknown>(null);
  const [diagnosticText, setDiagnosticText] = useState('');
  const [diagnosticTool, setDiagnosticTool] = useState<'hvigor' | 'ohpm' | 'hdc' | 'hilog'>('hvigor');
  const [query, setQuery] = useState('');
  const [migrationTarget, setMigrationTarget] = useState('');
  const [migrationPlan, setMigrationPlan] = useState<Awaited<ReturnType<typeof controller.planMigration>> | null>(null);
  const [activeResource, setActiveResource] = useState<HarmonyPreviewResource | null>(previewResources[0] ?? null);

  const run = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key); setError(null);
    try { const result = await action(); setOutput(result); return result; }
    catch (cause) { setError(errorText(cause)); return null; }
    finally { setBusy(null); }
  };

  useEffect(() => { setAnalysis(null); setTools(null); setOutput(null); setMigrationPlan(null); }, [workspaceRoot]);
  const unavailable = !workspaceRoot;
  const toolAction = (action: HcodeToolAction, key: string) => workspaceRoot && run(key, () => controller.runToolAction(workspaceRoot, action));
  const title = useMemo(() => SECTIONS.find(([id]) => id === section)?.[1] ?? '工作台', [section]);

  const renderOverview = () => <HarmonyToolCard eyebrow="PROJECT INTELLIGENCE" title="HarmonyOS 项目画像" tone="accent" actions={<button disabled={unavailable || busy === 'analyze'} onClick={() => workspaceRoot && void run('analyze', async () => { const value = await controller.analyzeProject(workspaceRoot); setAnalysis(value); return value; })}>{busy === 'analyze' ? '分析中…' : '分析项目'}</button>}>
    {!analysis ? <div className="harmony-empty">选择项目后，通过 HCode Project RPC 分析模块、页面、组件、路由、状态与风险。</div> : <><div className="harmony-metrics"><b>{analysis.moduleCount}<small>模块</small></b><b>{analysis.pageCount}<small>页面</small></b><b>{analysis.componentCount}<small>组件</small></b><b>{analysis.risks.length}<small>风险</small></b></div><p>{analysis.summary}</p>{analysis.risks.map((risk) => <div className="harmony-finding" key={risk}>! {risk}</div>)}</>}
  </HarmonyToolCard>;

  const renderToolchain = () => <><HarmonyToolCard eyebrow="OHPM · HVIGOR" title="工具链与构建" actions={<button disabled={unavailable || busy === 'detect'} onClick={() => workspaceRoot && void run('detect', async () => { const value = await controller.detectTools(workspaceRoot); setTools(value); return value; })}>检测工具链</button>}>
    <div className="harmony-tool-grid">{tools?.reports.map((item) => <div key={item.tool} data-status={item.status}><i /> <b>{item.tool}</b><small>{item.status}</small></div>) ?? <span className="harmony-empty">尚未检测</span>}</div>
  </HarmonyToolCard><HarmonyToolCard eyebrow="SAFE COMMAND PLAN" title="依赖与构建动作"><div className="harmony-actions"><button disabled={unavailable || !!busy} onClick={() => void toolAction('ohpmInstall', 'ohpm')}>ohpm install</button><button disabled={unavailable || !!busy} onClick={() => void toolAction({ hvigorBuild: { task: 'assembleHap' } }, 'hvigor')}>assembleHap</button></div><ResultBlock value={output} /></HarmonyToolCard></>;

  const renderDiagnostics = () => <HarmonyToolCard eyebrow="ARKTS · ARKUI" title="统一诊断 Inspector"><div className="harmony-form-row"><select value={diagnosticTool} onChange={(event) => setDiagnosticTool(event.target.value as typeof diagnosticTool)}><option>hvigor</option><option>ohpm</option><option>hdc</option><option>hilog</option></select><button disabled={!diagnosticText.trim() || !!busy} onClick={() => void run('diagnose', () => controller.summarizeDiagnostics({ tool: diagnosticTool, stdout: diagnosticText, stderr: '' }))}>解析诊断</button></div><textarea value={diagnosticText} onChange={(event) => setDiagnosticText(event.target.value)} placeholder="粘贴 ArkTS、ArkUI、Hvigor 或设备输出" rows={9} /><ResultBlock value={output} /></HarmonyToolCard>;

  const renderDevice = (logs: boolean) => <HarmonyToolCard eyebrow={logs ? 'HILOG STREAM' : 'HDC TARGETS'} title={logs ? '设备日志' : '设备 Inspector'}><div className="harmony-actions"><button disabled={unavailable || !!busy} onClick={() => void toolAction(logs ? { hilogRead: { lines: 500 } } : 'hdcListTargets', logs ? 'logs' : 'devices')}>{logs ? '读取最近 500 行' : '刷新设备'}</button></div><ResultBlock value={output} /></HarmonyToolCard>;

  const renderDocs = () => <HarmonyToolCard eyebrow="HARMONY DOCS BUNDLE" title="文档检索"><div className="harmony-form-row"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ArkUI Navigation、权限、媒体…" onKeyDown={(event) => event.key === 'Enter' && query.trim() && void run('docs', () => controller.searchDocs(query.trim()))} /><button disabled={!query.trim() || !!busy} onClick={() => void run('docs', () => controller.searchDocs(query.trim()))}>搜索</button></div><ResultBlock value={output} /></HarmonyToolCard>;

  const renderMigration = () => <HarmonyToolCard eyebrow="MIGRATION PIPELINE" title="迁移规划与骨架生成"><div className="harmony-form-row"><input value={migrationTarget} onChange={(event) => setMigrationTarget(event.target.value)} placeholder="目标 HarmonyOS 项目路径" /><button disabled={unavailable || !migrationTarget.trim() || !!busy} onClick={() => workspaceRoot && void run('plan', async () => { const value = await controller.planMigration(workspaceRoot, migrationTarget.trim()); setMigrationPlan(value); return value; })}>生成计划</button></div>{migrationPlan && <button className="harmony-primary" disabled={!!busy} onClick={() => workspaceRoot && void run('generate', () => controller.generateMigration(workspaceRoot, migrationPlan.targetProject))}>生成迁移骨架</button>}<ResultBlock value={output} /></HarmonyToolCard>;

  const renderPreview = (galleryOnly: boolean) => { const resources = previewResources.filter((item) => galleryOnly ? item.subtitle?.toLowerCase().includes('appgallery') : true); return <HarmonyToolCard eyebrow={galleryOnly ? 'DISTRIBUTION' : 'WEBVIEW · VIDEO'} title={galleryOnly ? 'AppGallery 资源' : '运行与媒体预览'}><div className="harmony-preview-layout"><nav>{resources.map((item) => <button data-active={activeResource?.id === item.id || undefined} key={item.id} onClick={() => setActiveResource(item)}><b>{item.title}</b><small>{item.kind} · {item.subtitle}</small></button>)}</nav><div className="harmony-preview-stage">{activeResource && resources.some((item) => item.id === activeResource.id) ? <>{activeResource.kind === 'video' ? <video controls src={activeResource.url} /> : <iframe title={activeResource.title} src={activeResource.url} sandbox="allow-forms allow-scripts allow-same-origin" />} {controller.openResource && <button onClick={() => void controller.openResource?.(activeResource)}>在受控宿主中打开</button>}</> : <div className="harmony-empty">由接线层提供受信任的 WebView、视频或 AppGallery 资源。</div>}</div></div></HarmonyToolCard>; };

  return <div className={`harmony-workbench ${className}`}><aside><div className="harmony-brand"><span>H</span><div><b>HarmonyOS</b><small>HCode Workbench</small></div></div><nav>{SECTIONS.map(([id, label, index]) => <button key={id} data-active={section === id || undefined} onClick={() => { setSection(id); setOutput(null); setError(null); }}><small>{index}</small>{label}</button>)}</nav><footer>{workspaceRoot ?? '未选择项目'}</footer></aside><main><header><div><small>HARMONY WORKBENCH / {title.toUpperCase()}</small><h2>{title} Inspector</h2></div><span data-ready={!unavailable}>{unavailable ? '等待项目' : 'RPC READY'}</span></header><div className="harmony-workbench__canvas">{error && <div className="harmony-error">{error}</div>}{section === 'overview' && renderOverview()}{section === 'toolchain' && renderToolchain()}{section === 'diagnostics' && renderDiagnostics()}{section === 'devices' && renderDevice(false)}{section === 'logs' && renderDevice(true)}{section === 'docs' && renderDocs()}{section === 'migration' && renderMigration()}{section === 'preview' && renderPreview(false)}{section === 'appgallery' && renderPreview(true)}</div></main></div>;
}
