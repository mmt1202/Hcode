import type { PerformanceCategory, PerformanceMetric } from './types';

export const CATEGORY_LABELS: Record<PerformanceCategory, string> = { webview: 'WebView', video: '短视频', startup: '启动', memory: '内存', frame: '帧率', network: '网络' };

export function MetricOverview({ metrics, category, onCategoryChange }: { metrics: PerformanceMetric[]; category: PerformanceCategory | 'all'; onCategoryChange: (category: PerformanceCategory | 'all') => void }) {
  const filtered = category === 'all' ? metrics : metrics.filter((metric) => metric.category === category);
  return <section className="perf-metrics">
    <div className="perf-tabs" role="tablist"><button role="tab" aria-selected={category === 'all'} onClick={() => onCategoryChange('all')}>总览</button>{Object.entries(CATEGORY_LABELS).map(([id, label]) => <button role="tab" aria-selected={category === id} key={id} onClick={() => onCategoryChange(id as PerformanceCategory)}>{label}</button>)}</div>
    <div className="perf-metric-grid">{filtered.length === 0 ? <div className="perf-empty perf-empty--metrics">当前会话没有此类指标。</div> : filtered.map((metric) => <article className={`perf-metric is-${metric.status}`} key={metric.id} title={metric.description}>
      <div><span>{CATEGORY_LABELS[metric.category]}</span><i /></div><strong>{formatValue(metric.value, metric.unit)}</strong><footer><span>{metric.label}</span>{metric.delta !== undefined && <em className={metric.delta > 0 ? 'is-up' : 'is-down'}>{metric.delta > 0 ? '↑' : '↓'} {Math.abs(metric.delta).toFixed(1)}%</em>}</footer>
    </article>)}</div>
  </section>;
}

export function formatValue(value: number, unit: string) {
  const digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
  return `${value.toLocaleString('zh-CN', { maximumFractionDigits: digits })}${unit ? ` ${unit}` : ''}`;
}

