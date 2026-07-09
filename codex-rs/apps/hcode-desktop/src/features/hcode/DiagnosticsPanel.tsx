import { useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import type { HcodeDiagnosticsSummarizeResponse } from '@generated/app-server/v2/HcodeDiagnosticsSummarizeResponse';
import type { HcodeToolKind } from '@generated/app-server/v2/HcodeToolKind';

export default function DiagnosticsPanel() {
  const { methods } = useAppServer();
  const [tool, setTool] = useState<HcodeToolKind>('hvigor');
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HcodeDiagnosticsSummarizeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSummarize = async () => {
    if (!methods) return;
    setLoading(true);
    setError(null);
    try {
      const r = await methods.hcodeDiagnosticsSummarize({
        tool,
        status: 'failed' as const,
        exitCode: null,
        stdout,
        stderr
      });
      setResult(r);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontWeight: 600, fontSize: 13 }}>构建诊断</div>
      <select className="input" value={tool} onChange={(e) => setTool(e.target.value as HcodeToolKind)}>
        <option value="hvigor">hvigor</option>
        <option value="ohpm">ohpm</option>
        <option value="hdc">hdc</option>
        <option value="hilog">hilog</option>
      </select>
      <textarea
        className="textarea"
        placeholder="粘贴 stdout..."
        value={stdout}
        onChange={(e) => setStdout(e.target.value)}
        rows={4}
        style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}
      />
      <textarea
        className="textarea"
        placeholder="粘贴 stderr..."
        value={stderr}
        onChange={(e) => setStderr(e.target.value)}
        rows={4}
        style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}
      />
      <button
        className="btn btn-primary btn-sm"
        onClick={() => void handleSummarize()}
        disabled={loading || (!stdout.trim() && !stderr.trim())}
      >
        {loading ? '分析中...' : '分析诊断'}
      </button>
      {error && <div className="badge badge-error">{error}</div>}
      {result && (
        <div className="card" style={{ fontSize: 12 }}>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 11 }}>
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
