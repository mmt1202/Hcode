import { useEffect, useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import { createHcodeToolAction, type HcodeToolActionKind } from './hcodeToolActions';
import { toCommandExecParams } from './hcodeToolCommand';
import type { CommandExecResponse } from '@generated/app-server/v2/CommandExecResponse';
import type { HcodeDiagnosticsSummarizeResponse } from '@generated/app-server/v2/HcodeDiagnosticsSummarizeResponse';
import type { HcodeToolsBuildCommandResponse } from '@generated/app-server/v2/HcodeToolsBuildCommandResponse';
import type { HcodeToolsDetectResponse } from '@generated/app-server/v2/HcodeToolsDetectResponse';

const ACTIONS: Array<{ kind: HcodeToolActionKind; label: string; detail: string }> = [
  { kind: 'build', label: '构建 HAP', detail: 'Hvigor' },
  { kind: 'dependencies', label: '安装依赖', detail: 'ohpm' },
  { kind: 'devices', label: '检测设备', detail: 'hdc' },
  { kind: 'install', label: '安装应用', detail: 'hdc' },
  { kind: 'launch', label: '启动 Ability', detail: 'hdc' },
  { kind: 'logs', label: '读取日志', detail: 'hilog' },
];

export default function ToolchainPanel() {
  const { methods } = useAppServer();
  const workspace = useAppStore((state) => state.selectedProjectCwd);
  const [report, setReport] = useState<HcodeToolsDetectResponse | null>(null);
  const [selectedAction, setSelectedAction] = useState<HcodeToolActionKind>('build');
  const [buildTask, setBuildTask] = useState('assembleHap');
  const [packagePath, setPackagePath] = useState('entry/build/default/outputs/default/entry-default-signed.hap');
  const [bundleName, setBundleName] = useState('');
  const [abilityName, setAbilityName] = useState('EntryAbility');
  const [logLines, setLogLines] = useState('200');
  const [planned, setPlanned] = useState<HcodeToolsBuildCommandResponse | null>(null);
  const [result, setResult] = useState<CommandExecResponse | null>(null);
  const [diagnostics, setDiagnostics] = useState<HcodeDiagnosticsSummarizeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);

  const detect = () => {
    if (!methods || !workspace) return;
    setLoading(true);
    setError(null);
    void methods.hcodeToolsDetect({ workspaceRoot: workspace })
      .then(setReport)
      .catch((cause: Error) => setError(cause.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setReport(null);
    setPlanned(null);
    setResult(null);
    setDiagnostics(null);
    if (workspace) detect();
    // Runtime reconnect should intentionally refresh tool paths.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace, methods]);

  const planAction = async () => {
    if (!methods || !workspace) return;
    setError(null);
    setResult(null);
    setDiagnostics(null);
    try {
      const action = createHcodeToolAction(selectedAction, {
        buildTask,
        packagePath,
        bundleName,
        abilityName,
        logLines,
      });
      setPlanned(await methods.hcodeToolsBuildCommand({ workspaceRoot: workspace, action }));
    } catch (cause) {
      setPlanned(null);
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const executeAction = async () => {
    if (!methods || !planned) return;
    setRunning(true);
    setError(null);
    setResult(null);
    setDiagnostics(null);
    try {
      const execution = await methods.commandExec(toCommandExecParams(planned));
      setResult(execution);
      setDiagnostics(await methods.hcodeDiagnosticsSummarize({
        tool: planned.tool,
        status: execution.exitCode === 0 ? 'succeeded' : 'failed',
        exitCode: execution.exitCode,
        stdout: execution.stdout,
        stderr: execution.stderr,
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setRunning(false);
    }
  };

  if (!workspace) {
    return <p className="inspector-empty">选择项目后可检测并运行 DevEco、Hvigor、ohpm、hdc 和 hilog。</p>;
  }

  return (
    <section className="toolchain-panel">
      <div className="panel-action-row">
        <span>Harmony 工具链</span>
        <button className="btn btn-ghost btn-sm" onClick={detect} disabled={loading}>
          {loading ? '检测中…' : '重新检测'}
        </button>
      </div>

      <div className="toolchain-status-grid">
        {report?.reports.map((item) => (
          <div className={`toolchain-status ${item.status}`} key={item.tool} title={item.detected?.resolvedPath ?? item.candidateCommands.join(', ')}>
            <span />
            <strong>{item.tool}</strong>
            <small>{item.status === 'available' ? '可用' : '缺失'}</small>
          </div>
        ))}
      </div>

      <div className="tool-action-picker" role="tablist" aria-label="Harmony 工具操作">
        {ACTIONS.map((action) => (
          <button
            type="button"
            role="tab"
            aria-selected={selectedAction === action.kind}
            className={selectedAction === action.kind ? 'active' : ''}
            key={action.kind}
            onClick={() => { setSelectedAction(action.kind); setPlanned(null); }}
          >
            <strong>{action.label}</strong><small>{action.detail}</small>
          </button>
        ))}
      </div>

      <div className="tool-action-form">
        {selectedAction === 'build' && <label>构建任务<input className="input" value={buildTask} onChange={(event) => setBuildTask(event.target.value)} /></label>}
        {selectedAction === 'install' && <label>项目内 HAP/HSP 路径<input className="input" value={packagePath} onChange={(event) => setPackagePath(event.target.value)} /></label>}
        {selectedAction === 'launch' && (
          <>
            <label>Bundle 名称<input className="input" value={bundleName} onChange={(event) => setBundleName(event.target.value)} placeholder="com.example.app" /></label>
            <label>Ability 名称<input className="input" value={abilityName} onChange={(event) => setAbilityName(event.target.value)} /></label>
          </>
        )}
        {selectedAction === 'logs' && <label>读取行数<input className="input" inputMode="numeric" value={logLines} onChange={(event) => setLogLines(event.target.value)} /></label>}
        <button className="btn btn-primary btn-sm" onClick={() => void planAction()}>生成安全命令</button>
      </div>

      {error && <p className="inspector-error">{error}</p>}

      {planned && (
        <div className="tool-command-review">
          <span>执行前确认</span>
          <strong>{planned.actionDescription}</strong>
          <code>{[planned.program, ...planned.args].join(' ')}</code>
          <small>{planned.workingDir}</small>
          <button className="btn btn-primary btn-sm" disabled={running} onClick={() => void executeAction()}>
            {running ? '正在执行…' : '通过 Codex Sandbox 执行'}
          </button>
        </div>
      )}

      {result && (
        <div className={`tool-command-result ${result.exitCode === 0 ? 'succeeded' : 'failed'}`}>
          <div><strong>{result.exitCode === 0 ? '执行完成' : '执行失败'}</strong><span>退出码 {result.exitCode}</span></div>
          {(result.stdout || result.stderr) && <pre>{[result.stdout, result.stderr].filter(Boolean).join('\n')}</pre>}
        </div>
      )}

      {diagnostics && (
        <div className="tool-diagnostics">
          <strong>{diagnostics.summary}</strong>
          {diagnostics.diagnostics.map((diagnostic, index) => (
            <div key={`${diagnostic.kind}-${index}`}>
              <span>{diagnostic.kind}</span>
              <p>{diagnostic.message}</p>
              {diagnostic.location && <small>{diagnostic.location}</small>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
