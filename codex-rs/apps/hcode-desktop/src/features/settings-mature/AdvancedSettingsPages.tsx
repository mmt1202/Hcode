import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { environmentIsSafe } from './security';
import type {
  DataImportRequest,
  DataTransferSettings,
  EnvironmentSettings,
  EnvironmentVariable,
  GitSettings,
  HookDefinition,
  HookSettings,
  LicenseCatalog,
  PersonalizationSettings,
  SavePhase,
  SettingsMatureController,
  ShortcutBinding,
  ShortcutSettings,
  TelemetrySettings,
  TransferCategory,
} from './types';

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="sm-card"><header><div><h3>{title}</h3>{description && <p>{description}</p>}</div></header><div className="sm-card__body">{children}</div></section>;
}

function Row({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <div className="sm-setting-row"><div><strong>{title}</strong>{description && <small>{description}</small>}</div><div className="sm-setting-row__control">{children}</div></div>;
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return <label className="sm-switch"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span aria-hidden="true" /><b className="sr-only">{label}</b></label>;
}

function PageActions({ phase, save, setPhase, reset }: { phase: SavePhase; save: () => Promise<void>; setPhase: (phase: SavePhase) => void; reset?: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const persist = async () => {
    setError(null);
    try { await save(); } catch (caught) { setPhase('error'); setError(caught instanceof Error ? caught.message : '保存失败'); }
  };
  return <div className="sm-inline-actions">{error && <span className="sm-status sm-status--error">{error}</span>}{reset && <button className="btn btn-ghost btn-sm" type="button" onClick={reset}>撤销</button>}<button className="btn btn-primary btn-sm" type="button" disabled={phase !== 'dirty'} onClick={() => void persist()}>{phase === 'saving' ? '正在保存…' : phase === 'saved' ? '已保存' : '保存'}</button></div>;
}

export function PersonalizationPage({ value, save, onSaved }: { value: PersonalizationSettings; save: (value: PersonalizationSettings) => Promise<PersonalizationSettings>; onSaved: () => void }) {
  const [draft, setDraft] = useState(value); const [phase, setPhase] = useState<SavePhase>('idle');
  const update = (patch: Partial<PersonalizationSettings>) => { setDraft((current) => ({ ...current, ...patch })); setPhase('dirty'); };
  return <div className="sm-advanced"><PageActions phase={phase} setPhase={setPhase} save={async () => { setPhase('saving'); setDraft(await save(draft)); setPhase('saved'); onSaved(); }} />
    <Card title="新任务体验" description="决定新项目和空任务如何帮助你快速开始。">
      <Row title="空状态内容" description="选择首页优先展示的内容。"><select className="input" value={draft.emptyState} onChange={(e) => update({ emptyState: e.target.value as PersonalizationSettings['emptyState'] })}><option value="suggestions">任务建议</option><option value="recent-projects">最近项目</option><option value="minimal">极简输入框</option></select></Row>
      <Row title="显示引导提示" description="在尚未使用过的功能旁展示简短说明。"><Toggle label="显示引导提示" checked={draft.showOnboardingHints} onChange={(showOnboardingHints) => update({ showOnboardingHints })} /></Row>
      <Row title="显示最近项目"><Toggle label="显示最近项目" checked={draft.showRecentProjects} onChange={(showRecentProjects) => update({ showRecentProjects })} /></Row>
      <Row title="恢复上次项目" description="启动后回到最后使用的工作目录。"><Toggle label="恢复上次项目" checked={draft.restoreLastProject} onChange={(restoreLastProject) => update({ restoreLastProject })} /></Row>
    </Card>
    <Card title="Agent 表达" description="只影响界面偏好，不改写系统安全规则。">
      <Row title="默认回答风格"><select className="input" value={draft.responseStyle} onChange={(e) => update({ responseStyle: e.target.value as PersonalizationSettings['responseStyle'] })}><option value="concise">简洁</option><option value="balanced">平衡</option><option value="detailed">详细</option></select></Row>
      <Row title="任务完成动效"><Toggle label="任务完成动效" checked={draft.celebrateCompletedTasks} onChange={(celebrateCompletedTasks) => update({ celebrateCompletedTasks })} /></Row>
    </Card>
  </div>;
}

const SHORTCUT_CATEGORY: Record<ShortcutBinding['category'], string> = { general: '通用', composer: '输入与发送', approval: '审批', panels: '面板', navigation: '导航' };

function withShortcutConflicts(bindings: ShortcutBinding[]): ShortcutBinding[] {
  return bindings.map((binding) => {
    const keys = binding.keys.join('+').toLowerCase();
    const conflict = keys ? bindings.find((candidate) => candidate.id !== binding.id && candidate.scope === binding.scope && candidate.keys.join('+').toLowerCase() === keys) : undefined;
    return { ...binding, conflictWith: conflict?.command };
  });
}

function ShortcutRecorder({ value, disabled, onChange }: { value: string[]; disabled: boolean; onChange: (value: string[]) => void }) {
  const record = (event: KeyboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const keys = [event.metaKey ? 'Meta' : '', event.ctrlKey ? 'Ctrl' : '', event.altKey ? 'Alt' : '', event.shiftKey ? 'Shift' : '', !['Control', 'Meta', 'Alt', 'Shift'].includes(event.key) ? (event.key.length === 1 ? event.key.toUpperCase() : event.key) : ''].filter(Boolean);
    if (keys.length > 1 || (keys.length === 1 && !['Meta', 'Ctrl', 'Alt', 'Shift'].includes(keys[0]))) onChange(keys);
  };
  return <input className="input sm-key-recorder" aria-label="录制快捷键" readOnly value={value.join(' + ')} disabled={disabled} onKeyDown={record} placeholder="点击后按下快捷键" />;
}

export function ShortcutsPage({ value, controller, onSaved }: { value: ShortcutSettings; controller: SettingsMatureController; onSaved: () => void }) {
  const [draft, setDraft] = useState({ bindings: withShortcutConflicts(value.bindings) }); const [phase, setPhase] = useState<SavePhase>('idle'); const [query, setQuery] = useState('');
  const filtered = useMemo(() => draft.bindings.filter((binding) => `${binding.command} ${binding.description} ${SHORTCUT_CATEGORY[binding.category]}`.toLowerCase().includes(query.toLowerCase())), [draft.bindings, query]);
  const update = (id: string, keys: string[]) => { setDraft({ bindings: withShortcutConflicts(draft.bindings.map((item) => item.id === id ? { ...item, keys } : item)) }); setPhase('dirty'); };
  return <div className="sm-advanced"><div className="sm-toolbar"><input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索命令或快捷键" /><PageActions phase={phase} setPhase={setPhase} save={async () => { if (!controller.saveShortcuts) return; setPhase('saving'); const saved = await controller.saveShortcuts({ bindings: draft.bindings.map((binding) => ({ ...binding, conflictWith: undefined })) }); setDraft({ bindings: withShortcutConflicts(saved.bindings) }); setPhase('saved'); onSaved(); }} /></div>
    <div className="sm-shortcut-list">{filtered.map((binding) => <div className="sm-shortcut" key={binding.id}><div><span className="sm-eyebrow">{SHORTCUT_CATEGORY[binding.category]}</span><strong>{binding.command}</strong><small>{binding.description}</small>{binding.conflictWith && <em>与“{binding.conflictWith}”冲突</em>}</div><ShortcutRecorder value={binding.keys} disabled={!binding.editable} onChange={(keys) => update(binding.id, keys)} /><button className="btn btn-ghost btn-sm" type="button" disabled={!binding.editable} onClick={() => update(binding.id, binding.defaultKeys)}>恢复默认</button></div>)}</div>
  </div>;
}

export function GitSettingsPage({ value, save, onSaved }: { value: GitSettings; save: (value: GitSettings) => Promise<GitSettings>; onSaved: () => void }) {
  const [draft, setDraft] = useState(value); const [phase, setPhase] = useState<SavePhase>('idle');
  const update = (patch: Partial<GitSettings>) => { setDraft((current) => ({ ...current, ...patch })); setPhase('dirty'); };
  return <div className="sm-advanced"><PageActions phase={phase} setPhase={setPhase} save={async () => { setPhase('saving'); setDraft(await save(draft)); setPhase('saved'); onSaved(); }} />
    <Card title="分支与同步"><Row title="默认分支"><input className="input" value={draft.defaultBranch} onChange={(e) => update({ defaultBranch: e.target.value })} /></Row><Row title="新分支前缀"><input className="input" value={draft.branchPrefix} onChange={(e) => update({ branchPrefix: e.target.value })} /></Row><Row title="自动 Fetch"><Toggle label="自动 Fetch" checked={draft.autoFetch} onChange={(autoFetch) => update({ autoFetch })} /></Row><Row title="签名提交"><Toggle label="签名提交" checked={draft.signCommits} onChange={(signCommits) => update({ signCommits })} /></Row></Card>
    <Card title="Diff 与 Review"><Row title="Diff 布局"><select className="input" value={draft.diffLayout} onChange={(e) => update({ diffLayout: e.target.value as GitSettings['diffLayout'] })}><option value="unified">统一视图</option><option value="split">并排视图</option></select></Row><Row title="审查比较基线"><select className="input" value={draft.reviewBase} onChange={(e) => update({ reviewBase: e.target.value as GitSettings['reviewBase'] })}><option value="default-branch">默认分支</option><option value="merge-base">Merge base</option><option value="working-tree">工作区</option></select></Row></Card>
    <Card title="GitHub CLI 与 CI"><Row title="启用 GitHub CLI 集成"><Toggle label="GitHub CLI 集成" checked={draft.githubCliEnabled} onChange={(githubCliEnabled) => update({ githubCliEnabled })} /></Row><Row title="显示 CI 检查"><Toggle label="显示 CI 检查" checked={draft.showCiChecks} onChange={(showCiChecks) => update({ showCiChecks })} /></Row><Row title="自动刷新 CI"><Toggle label="自动刷新 CI" checked={draft.autoRefreshCi} onChange={(autoRefreshCi) => update({ autoRefreshCi })} /></Row></Card>
  </div>;
}

export function EnvironmentSettingsPage({ value, controller, onSaved }: { value: EnvironmentSettings; controller: SettingsMatureController; onSaved: () => void }) {
  const [draft, setDraft] = useState(value); const [phase, setPhase] = useState<SavePhase>('idle'); const [testingId, setTestingId] = useState<string | null>(null); const [operationError, setOperationError] = useState<string | null>(null);
  const update = (patch: Partial<EnvironmentSettings>) => { setDraft((current) => ({ ...current, ...patch })); setPhase('dirty'); };
  const updateVariable = (index: number, patch: Partial<EnvironmentVariable>) => update({ variables: draft.variables.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item) });
  const safe = environmentIsSafe(draft.variables);
  return <div className="sm-advanced"><div className="sm-toolbar"><button className="btn btn-ghost btn-sm" type="button" disabled={!controller.detectToolchains} onClick={() => { if (!controller.detectToolchains) return; setOperationError(null); void controller.detectToolchains().then((next) => { setDraft(next); setPhase('dirty'); }).catch((caught) => setOperationError(caught instanceof Error ? caught.message : '工具链检测失败')); }}>重新检测工具链</button><PageActions phase={phase} setPhase={setPhase} save={async () => { if (!controller.saveEnvironment) return; if (!safe) throw new Error('敏感环境变量必须使用 Secret 引用'); setPhase('saving'); setDraft(await controller.saveEnvironment(draft)); setPhase('saved'); onSaved(); }} /></div>
    {operationError && <div className="sm-warning" role="alert">{operationError}</div>}{!safe && <div className="sm-warning" role="alert">检测到敏感变量的明文值。请改用 Secret 引用后再保存。</div>}
    <Card title="执行环境" description="路径转换和命令执行仍由 HCode Runtime 处理。"><Row title="默认执行目标"><select className="input" value={draft.executionTarget} onChange={(e) => update({ executionTarget: e.target.value as EnvironmentSettings['executionTarget'] })}><option value="windows">Windows 本机</option><option value="wsl">WSL</option><option value="remote">远程环境</option></select></Row><Row title="默认 Shell"><input className="input" value={draft.defaultShell} onChange={(e) => update({ defaultShell: e.target.value })} /></Row><Row title="Windows 路径转换"><Toggle label="Windows 路径转换" checked={draft.translateWindowsPaths} onChange={(translateWindowsPaths) => update({ translateWindowsPaths })} /></Row>{draft.executionTarget === 'wsl' && <Row title="WSL 发行版"><input className="input" value={draft.wslDistribution || ''} onChange={(e) => update({ wslDistribution: e.target.value })} /></Row>}</Card>
    <Card title="远程环境" description="在线状态只展示 Runtime 的真实探测结果。">{draft.remotes.length === 0 ? <div className="sm-empty">Runtime 未返回远程环境。</div> : draft.remotes.map((remote) => <div className="sm-runtime-row" key={remote.id}><div><strong>{remote.name}</strong><small>{remote.kind.toUpperCase()} · {remote.address || remote.distribution || '地址未提供'}</small></div><span className={`sm-state-dot${remote.connected ? ' is-online' : ''}`}>{remote.connected == null ? '未检测' : remote.connected ? '已连接' : remote.statusMessage || '未连接'}</span><button className="btn btn-ghost btn-sm" disabled={!controller.testRemoteEnvironment || testingId === remote.id} onClick={() => { if (!controller.testRemoteEnvironment) return; setTestingId(remote.id); setOperationError(null); void controller.testRemoteEnvironment(remote.id).then((result) => setDraft((current) => ({ ...current, remotes: current.remotes.map((item) => item.id === result.id ? result : item) }))).catch((caught) => setOperationError(caught instanceof Error ? caught.message : '远程环境检测失败')).finally(() => setTestingId(null)); }}>测试</button></div>)}</Card>
    <Card title="工具链路径">{draft.toolchains.map((tool) => <div className="sm-runtime-row" key={tool.id}><div><strong>{tool.label}</strong><small>{tool.source || '用户配置'}</small></div><code>{tool.path || '未配置'}</code><span className={`sm-state-dot${tool.detected ? ' is-online' : ''}`}>{tool.detected ? '已检测' : '不可用'}</span></div>)}</Card>
    <Card title="环境变量" description="疑似凭据的变量只能绑定 Secret 引用，不能保存明文。"><div className="sm-variable-list">{draft.variables.map((variable, index) => <div className="sm-variable" key={`${variable.name}:${index}`}><input className="input" aria-label="变量名称" value={variable.name} onChange={(event) => updateVariable(index, { name: event.target.value })} /><input className="input" aria-label="变量值" disabled={Boolean(variable.secretRef)} value={variable.value || ''} placeholder={variable.secretRef ? '由 Secret 提供' : '变量值'} onChange={(event) => updateVariable(index, { value: event.target.value || undefined })} /><label><input type="checkbox" checked={Boolean(variable.secretRef)} onChange={(event) => updateVariable(index, event.target.checked ? { value: undefined, secretRef: { namespace: 'default', key: '', envVar: variable.name } } : { secretRef: undefined })} />Secret 引用</label>{variable.secretRef && <><input className="input" aria-label="Secret 命名空间" value={variable.secretRef.namespace} onChange={(event) => updateVariable(index, { secretRef: { ...variable.secretRef!, namespace: event.target.value } })} /><input className="input" aria-label="Secret 名称" value={variable.secretRef.key} onChange={(event) => updateVariable(index, { secretRef: { ...variable.secretRef!, key: event.target.value, envVar: variable.name } })} /></>}<button className="btn btn-ghost btn-sm" type="button" onClick={() => update({ variables: draft.variables.filter((_, itemIndex) => itemIndex !== index) })}>移除</button></div>)}</div><button className="btn btn-ghost btn-sm sm-card-action" type="button" onClick={() => update({ variables: [...draft.variables, { name: '', value: '', source: 'user' }] })}>＋ 添加变量</button></Card>
  </div>;
}

const HOOK_EVENT_LABEL: Record<HookDefinition['event'], string> = { preToolUse: '工具调用前', postToolUse: '工具调用后', taskStart: '任务开始', taskComplete: '任务完成' };

export function HooksPage({ value, save, onSaved }: { value: HookSettings; save: (value: HookSettings) => Promise<HookSettings>; onSaved: () => void }) {
  const [draft, setDraft] = useState(value); const [phase, setPhase] = useState<SavePhase>('idle'); const [expanded, setExpanded] = useState<string | null>(null);
  const updateHook = (id: string, patch: Partial<HookDefinition>) => { setDraft((current) => ({ ...current, hooks: current.hooks.map((hook) => hook.id === id ? { ...hook, ...patch } : hook) })); setPhase('dirty'); };
  const addHook = () => { const id = `hook-${crypto.randomUUID()}`; setDraft((current) => ({ ...current, hooks: [...current.hooks, { id, name: '新 Hook', scope: 'user', event: 'preToolUse', command: '', enabled: false, trusted: false, timeoutSeconds: 30 }] })); setExpanded(id); setPhase('dirty'); };
  return <div className="sm-advanced"><PageActions phase={phase} setPhase={setPhase} save={async () => { setPhase('saving'); setDraft(await save(draft)); setPhase('saved'); onSaved(); }} />
    <div className="sm-warning"><strong>Hook 会执行本机命令。</strong> 项目 Hook 只有在工作区受信任时才会运行，且仍必须经过 Runtime 的安全策略。</div>
    <Card title="工作区信任"><Row title="信任当前项目的 Hooks" description="仅对你已检查过的仓库启用。"><Toggle label="信任项目 Hooks" checked={draft.projectTrusted} onChange={(projectTrusted) => { setDraft({ ...draft, projectTrusted }); setPhase('dirty'); }} /></Row></Card>
    <Card title="Hooks">{draft.hooks.length === 0 ? <div className="sm-empty">尚未配置 Hook。</div> : draft.hooks.map((hook) => <div className="sm-hook" key={hook.id}><button className="sm-hook__summary" onClick={() => setExpanded(expanded === hook.id ? null : hook.id)}><span><strong>{hook.name}</strong><small>{HOOK_EVENT_LABEL[hook.event]} · {hook.scope === 'project' ? '项目' : '用户'}</small></span><span>{hook.enabled ? '已启用' : '已停用'} · {expanded === hook.id ? '收起' : '编辑'}</span></button>{expanded === hook.id && <div className="sm-hook__editor"><label>名称<input className="input" value={hook.name} onChange={(e) => updateHook(hook.id, { name: e.target.value })} /></label><label>作用域<select className="input" value={hook.scope} onChange={(e) => updateHook(hook.id, { scope: e.target.value as HookDefinition['scope'] })}><option value="user">用户</option><option value="project">项目</option></select></label><label>触发时机<select className="input" value={hook.event} onChange={(e) => updateHook(hook.id, { event: e.target.value as HookDefinition['event'] })}>{Object.entries(HOOK_EVENT_LABEL).map(([event, label]) => <option key={event} value={event}>{label}</option>)}</select></label><Row title="启用"><Toggle label="启用 Hook" checked={hook.enabled} onChange={(enabled) => updateHook(hook.id, { enabled })} /></Row><Row title="信任此 Hook"><Toggle label="信任 Hook" checked={hook.trusted} onChange={(trusted) => updateHook(hook.id, { trusted })} /></Row><label>命令<textarea className="input sm-command-input" value={hook.command} onChange={(e) => updateHook(hook.id, { command: e.target.value })} /></label><label>工作目录<input className="input" value={hook.workingDirectory || ''} onChange={(e) => updateHook(hook.id, { workingDirectory: e.target.value || undefined })} /></label><label>超时（秒）<input className="input" type="number" min="1" max="3600" value={hook.timeoutSeconds} onChange={(e) => updateHook(hook.id, { timeoutSeconds: Number(e.target.value) })} /></label><button className="btn btn-ghost btn-sm sm-danger-action" type="button" onClick={() => { setDraft((current) => ({ ...current, hooks: current.hooks.filter((item) => item.id !== hook.id) })); setExpanded(null); setPhase('dirty'); }}>删除 Hook</button></div>}</div>)}<button className="btn btn-ghost btn-sm sm-card-action" type="button" onClick={addHook}>＋ 添加 Hook</button></Card>
  </div>;
}

const TRANSFER_LABEL: Record<TransferCategory, string> = { conversations: '对话与任务', memories: '记忆', settings: '设置', 'agent-data': '外部 Agent 数据' };

export function DataTransferPage({ value, controller }: { value: DataTransferSettings; controller: SettingsMatureController }) {
  const [categories, setCategories] = useState<TransferCategory[]>(['conversations', 'memories', 'settings']); const [format, setFormat] = useState<'zip' | 'json'>(value.exportFormats[0] || 'zip'); const [source, setSource] = useState<DataImportRequest['source']>(value.importSources[0] || 'hcode'); const [conflictPolicy, setConflictPolicy] = useState<DataImportRequest['conflictPolicy']>('merge'); const [result, setResult] = useState<string | null>(null); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const toggle = (category: TransferCategory) => setCategories((current) => current.includes(category) ? current.filter((item) => item !== category) : [...current, category]);
  return <div className="sm-advanced sm-transfer-grid"><Card title="导出 HCode 数据" description="Secret、Token、凭据和敏感日志始终排除。"><div className="sm-choice-list">{Object.entries(TRANSFER_LABEL).map(([id, label]) => <label key={id}><input type="checkbox" checked={categories.includes(id as TransferCategory)} onChange={() => toggle(id as TransferCategory)} />{label}</label>)}</div><Row title="文件格式"><select className="input" value={format} onChange={(e) => setFormat(e.target.value as 'zip' | 'json')}>{value.exportFormats.map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}</select></Row><button className="btn btn-primary" disabled={!controller.exportData || busy || categories.length === 0} onClick={() => { if (!controller.exportData) return; setBusy(true); setResult(null); setError(null); void controller.exportData({ categories, format, includeSensitive: false }).then((next) => setResult(`已导出 ${next.exportedCount ?? 0} 项${next.fileName ? `：${next.fileName}` : ''}${next.warnings.length ? `；${next.warnings.join('；')}` : ''}`)).catch((caught) => setError(caught instanceof Error ? caught.message : '导出失败')).finally(() => setBusy(false)); }}>选择保存位置并导出</button></Card>
    <Card title="导入数据" description="先由 Controller 选择真实文件，再按冲突策略写入。"><Row title="来源"><select className="input" value={source} onChange={(e) => setSource(e.target.value as DataImportRequest['source'])}>{value.importSources.map((item) => <option key={item} value={item}>{item}</option>)}</select></Row><Row title="冲突处理"><select className="input" value={conflictPolicy} onChange={(e) => setConflictPolicy(e.target.value as DataImportRequest['conflictPolicy'])}><option value="skip">跳过已有数据</option><option value="merge">合并</option><option value="replace">替换</option></select></Row><button className="btn btn-secondary" disabled={!controller.importData || busy || categories.length === 0} onClick={() => { if (!controller.importData) return; setBusy(true); setResult(null); setError(null); void controller.importData({ source, categories, conflictPolicy }).then((next) => setResult(`已导入 ${next.importedCount ?? 0} 项${next.warnings.length ? `；${next.warnings.join('；')}` : ''}`)).catch((caught) => setError(caught instanceof Error ? caught.message : '导入失败')).finally(() => setBusy(false)); }}>选择文件并导入</button></Card>{result && <div className="sm-transfer-result" role="status">{result}</div>}{error && <div className="sm-transfer-result sm-transfer-result--error" role="alert">{error}</div>}
  </div>;
}

export function LicensesPage({ value, controller }: { value: LicenseCatalog; controller: SettingsMatureController }) {
  const [query, setQuery] = useState(''); const [selected, setSelected] = useState(value.entries[0]?.id);
  const entries = value.entries.filter((entry) => `${entry.name} ${entry.license} ${entry.notice || ''}`.toLowerCase().includes(query.toLowerCase())); const active = value.entries.find((entry) => entry.id === selected) || entries[0];
  return <div className="sm-license-layout"><div className="sm-license-list"><input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索组件或许可证" />{entries.map((entry) => <button className={entry.id === active?.id ? 'is-active' : ''} key={entry.id} onClick={() => setSelected(entry.id)}><strong>{entry.name}</strong><small>{entry.license}</small></button>)}</div><div className="sm-license-detail">{active ? <><header><div><span className="sm-eyebrow">{value.productName} {value.productVersion || ''}</span><h3>{active.name}</h3><p>{active.license}</p></div><button className="btn btn-ghost btn-sm" disabled={!controller.revealLicenseSource} onClick={() => void controller.revealLicenseSource?.(active.sourcePath)}>查看来源</button></header><code>{active.sourcePath}</code><pre>{active.notice || '该条目没有单独 NOTICE 文本；请查看来源许可证文件。'}</pre>{active.homepage && <a href={active.homepage} target="_blank" rel="noreferrer">项目主页 ↗</a>}</> : <div className="sm-empty">没有匹配的许可证条目。</div>}</div></div>;
}

export function TelemetryPage({ value, save, controller, onSaved }: { value: TelemetrySettings; save: (value: TelemetrySettings) => Promise<TelemetrySettings>; controller: SettingsMatureController; onSaved: () => void }) {
  const [draft, setDraft] = useState(value); const [phase, setPhase] = useState<SavePhase>('idle'); const update = (patch: Partial<TelemetrySettings>) => { setDraft((current) => ({ ...current, ...patch })); setPhase('dirty'); };
  return <div className="sm-advanced"><PageActions phase={phase} setPhase={setPhase} save={async () => { setPhase('saving'); setDraft(await save(draft)); setPhase('saved'); onSaved(); }} />
    <Card title="诊断与使用数据" description="默认策略和采集范围必须与 Runtime 返回的实际策略一致。"><Row title="允许遥测" description={draft.enabled ? 'HCode 将仅发送下方已启用的类别。' : '所有可选遥测均已关闭。'}><Toggle label="允许遥测" checked={draft.enabled} onChange={(enabled) => update({ enabled })} /></Row><Row title="崩溃报告"><Toggle label="崩溃报告" checked={draft.crashReports} onChange={(crashReports) => update({ crashReports })} /></Row><Row title="性能指标"><Toggle label="性能指标" checked={draft.performanceMetrics} onChange={(performanceMetrics) => update({ performanceMetrics })} /></Row><Row title="功能使用统计"><Toggle label="功能使用统计" checked={draft.featureUsage} onChange={(featureUsage) => update({ featureUsage })} /></Row></Card>
    <Card title="采集范围">{draft.disclosures.map((item) => <div className="sm-disclosure" key={item.id}><span className={`sm-state-dot${item.collected && draft.enabled ? ' is-online' : ''}`}>{item.collected && draft.enabled ? '采集' : '不采集'}</span><div><strong>{item.label}</strong><small>{item.description}</small>{item.containsContent && <em>可能包含任务内容</em>}</div></div>)}{draft.endpointLabel && <p className="sm-footnote">发送目标：{draft.endpointLabel}</p>}<button className="btn btn-ghost btn-sm" disabled={!controller.openTelemetryPolicy} onClick={() => void controller.openTelemetryPolicy?.()}>查看隐私政策</button></Card>
  </div>;
}
