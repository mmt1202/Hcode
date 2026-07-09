import { useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import type { HcodeProjectAnalyzeResponse } from '@generated/app-server/v2/HcodeProjectAnalyzeResponse';

export default function ProjectAnalysisPanel() {
  const { methods } = useAppServer();
  const [projectPath, setProjectPath] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HcodeProjectAnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (!methods || !projectPath.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const r = await methods.hcodeProjectAnalyze({ projectRoot: projectPath.trim() });
      setResult(r);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontWeight: 600, fontSize: 13 }}>项目分析</div>
      <input
        className="input"
        placeholder="项目路径 (绝对路径)"
        value={projectPath}
        onChange={(e) => setProjectPath(e.target.value)}
      />
      <button
        className="btn btn-primary btn-sm"
        onClick={() => void handleAnalyze()}
        disabled={loading || !projectPath.trim()}
      >
        {loading ? '分析中...' : '开始分析'}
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
