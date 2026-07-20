import { useMemo, useState } from 'react';
import type { EnvironmentCapability } from './types';

interface EnvironmentMatrixProps {
  capabilities: EnvironmentCapability[];
}

const statusText: Record<EnvironmentCapability['status'], string> = {
  available: '可用', degraded: '受限', unavailable: '不可用', unknown: '未知',
};

export function EnvironmentMatrix({ capabilities }: EnvironmentMatrixProps) {
  const categories = useMemo(() => Array.from(new Set(capabilities.map((item) => item.category))), [capabilities]);
  const [category, setCategory] = useState('all');
  const visible = category === 'all' ? capabilities : capabilities.filter((item) => item.category === category);

  return (
    <section className="runtime-environment-panel">
      <header className="runtime-tab-header">
        <div><span className="runtime-health-kicker">ENVIRONMENT MATRIX</span><h2>环境能力</h2><p>显示 Runtime 实际探测到的桌面、执行与开发环境能力。</p></div>
        <select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">全部分类</option>{categories.map((name) => <option key={name} value={name}>{name}</option>)}</select>
      </header>
      {visible.length === 0 ? <div className="runtime-health-empty"><strong>没有环境探测数据</strong><span>当前 Runtime 未报告匹配的能力项。</span></div> : (
        <div className="runtime-environment-grid">{visible.map((item) => (
          <article key={item.id} className={`runtime-environment-item status-${item.status}`}>
            <header><div><i /><strong>{item.name}</strong>{item.required && <em>必需</em>}</div><span>{statusText[item.status]}</span></header>
            {item.description && <p>{item.description}</p>}
            <dl>
              {item.observedVersion && <div><dt>版本</dt><dd>{item.observedVersion}</dd></div>}
              {item.observedPath && <div><dt>路径</dt><dd title={item.observedPath}>{item.observedPath}</dd></div>}
              {item.detail && <div><dt>状态</dt><dd>{item.detail}</dd></div>}
            </dl>
            {item.remediation && <footer><span>建议</span><p>{item.remediation}</p></footer>}
          </article>
        ))}</div>
      )}
    </section>
  );
}

