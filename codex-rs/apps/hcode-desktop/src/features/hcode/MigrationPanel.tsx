import { useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import type { HcodeMigrationPlanResponse } from '@generated/app-server/v2/HcodeMigrationPlanResponse';
import type { HcodeMigrationGenerateResponse } from '@generated/app-server/v2/HcodeMigrationGenerateResponse';

export default function MigrationPanel() {
  const { methods } = useAppServer();
  const [sourcePath, setSourcePath] = useState('');
  const [targetPath, setTargetPath] = useState('');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<HcodeMigrationPlanResponse | null>(null);
  const [generated, setGenerated] = useState<HcodeMigrationGenerateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePlan = async () => {
    if (!methods || !sourcePath.trim()) return;
    setLoading(true);
    setError(null);
    setPlan(null);
    setGenerated(null);
    try {
      const r = await methods.hcodeMigrationPlan({
        sourceRoot: sourcePath.trim(),
        targetProject: targetPath.trim() || sourcePath.trim() + '/harmony-target',
      });
      setPlan(r);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!methods || !plan) return;
    setLoading(true);
    setError(null);
    try {
      const r = await methods.hcodeMigrationGenerate({
        sourceRoot: sourcePath.trim(),
        targetProject: targetPath.trim() || sourcePath.trim() + '/harmony-target',
      });
      setGenerated(r);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontWeight: 600, fontSize: 13 }}>迁移规划</div>
      <input
        className="input"
        placeholder="源项目路径"
        value={sourcePath}
        onChange={(e) => setSourcePath(e.target.value)}
      />
      <input
        className="input"
        placeholder="目标路径 (可选)"
        value={targetPath}
        onChange={(e) => setTargetPath(e.target.value)}
      />
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => void handlePlan()}
          disabled={loading || !sourcePath.trim()}
        >
          {loading && !plan ? '生成中...' : '生成迁移计划'}
        </button>
        {plan && (
          <button
            className="btn btn-sm"
            onClick={() => void handleGenerate()}
            disabled={loading}
          >
            {loading ? '生成中...' : '生成骨架'}
          </button>
        )}
      </div>
      {error && <div className="badge badge-error">{error}</div>}
      {plan && (
        <div className="card" style={{ fontSize: 12 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>迁移计划</div>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 11 }}>
            {JSON.stringify(plan, null, 2)}
          </pre>
        </div>
      )}
      {generated && (
        <div className="card" style={{ fontSize: 12 }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>生成的骨架</div>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 11 }}>
            {JSON.stringify(generated, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
