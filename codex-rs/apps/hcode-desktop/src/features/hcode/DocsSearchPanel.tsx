import { useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import type { HcodeDocsSearchResponse } from '@generated/app-server/v2/HcodeDocsSearchResponse';

export default function DocsSearchPanel() {
  const { methods } = useAppServer();
  const [query, setQuery] = useState('');
  const [indexJson, setIndexJson] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HcodeDocsSearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!methods || !query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const r = await methods.hcodeDocsSearch({
        query: query.trim(),
        indexJson: indexJson.trim() || undefined,
      } as Parameters<typeof methods.hcodeDocsSearch>[0]);
      setResult(r);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontWeight: 600, fontSize: 13 }}>HarmonyOS 文档搜索</div>
      <input
        className="input"
        placeholder="搜索关键词..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') void handleSearch(); }}
      />
      <div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
          Docs bundle JSON (可选 — 粘贴 index.json 内容)
        </div>
        <textarea
          className="textarea"
          placeholder="待接入 docs bundle — 粘贴 index.json 或留空"
          value={indexJson}
          onChange={(e) => setIndexJson(e.target.value)}
          rows={3}
          style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}
        />
      </div>
      <button
        className="btn btn-primary btn-sm"
        onClick={() => void handleSearch()}
        disabled={loading || !query.trim()}
      >
        {loading ? '搜索中...' : '搜索'}
      </button>
      {error && <div className="badge badge-error">{error}</div>}
      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {(result as { results?: Array<{ title?: string; snippet?: string; url?: string }> }).results?.map((r, i) => (
            <div key={i} className="card" style={{ fontSize: 12 }}>
              {r.title && <div style={{ fontWeight: 600, marginBottom: 4 }}>{r.title}</div>}
              {r.snippet && <div style={{ color: 'var(--text-secondary)' }}>{r.snippet}</div>}
              {r.url && (
                <a href={r.url} style={{ fontSize: 11, color: 'var(--accent)', marginTop: 4 }}>
                  {r.url}
                </a>
              )}
            </div>
          ))}
          {!(result as { results?: unknown[] }).results?.length && (
            <div className="card" style={{ fontSize: 12 }}>
              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 11 }}>
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
