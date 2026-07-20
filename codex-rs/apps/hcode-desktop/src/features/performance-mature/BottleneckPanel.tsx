import { useState } from 'react';
import { AlertIcon, ArrowIcon, CodeIcon } from './PerformanceIcons';
import { CATEGORY_LABELS } from './MetricOverview';
import type { PerformanceBottleneck, PerformanceRecommendation, SourceLocation } from './types';

export function BottleneckPanel({ bottlenecks, recommendations, canNavigate, unavailableReason, onOpenLocation }: { bottlenecks: PerformanceBottleneck[]; recommendations: PerformanceRecommendation[]; canNavigate: boolean; unavailableReason?: string; onOpenLocation: (location: SourceLocation) => void }) {
  const [selectedId, setSelectedId] = useState<string | null>(bottlenecks[0]?.id || null);
  const selected = bottlenecks.find((item) => item.id === selectedId);
  return <section className="perf-insights">
    <div className="perf-panel"><header className="perf-panel__heading"><h3>瓶颈</h3><span>{bottlenecks.length} 项</span></header>{bottlenecks.length === 0 ? <div className="perf-empty">Runtime 未识别出瓶颈。</div> : <div className="perf-bottlenecks">{bottlenecks.map((item) => <button type="button" key={item.id} className={item.id === selectedId ? 'is-active' : ''} onClick={() => setSelectedId(item.id)}><span className={`perf-severity is-${item.severity}`}><AlertIcon /></span><span><small>{CATEGORY_LABELS[item.category]}</small><strong>{item.title}</strong><em>{item.summary}</em></span><ArrowIcon /></button>)}</div>}</div>
    <div className="perf-panel perf-insight-detail">{selected ? <><header><div><span className={`perf-severity is-${selected.severity}`}><AlertIcon /></span><span><small>{CATEGORY_LABELS[selected.category]} · {severityLabel(selected.severity)}</small><h3>{selected.title}</h3></span></div>{selected.confidence !== undefined && <em>置信度 {Math.round(selected.confidence * 100)}%</em>}</header><p>{selected.summary}</p>{selected.impact && <div className="perf-impact"><strong>影响</strong><span>{selected.impact}</span></div>}<div className="perf-evidence"><strong>Runtime 证据</strong>{selected.evidence.map((item, index) => <p key={`${index}:${item}`}>{item}</p>)}</div>{selected.location && <button type="button" className="perf-source" disabled={!canNavigate} title={!canNavigate ? unavailableReason : undefined} onClick={() => onOpenLocation(selected.location!)}><CodeIcon /><span><strong>{selected.location.path}</strong><small>{locationSuffix(selected.location)}</small></span><ArrowIcon /></button>}</> : <div className="perf-empty">选择瓶颈查看证据。</div>}</div>
    <div className="perf-panel perf-recommendations"><header className="perf-panel__heading"><h3>优化建议</h3><span>{recommendations.length} 项</span></header>{recommendations.length === 0 ? <div className="perf-empty">Runtime 未返回优化建议。</div> : recommendations.map((item) => <article key={item.id}><span className={`perf-priority is-${item.priority}`} /> <div><small>{CATEGORY_LABELS[item.category]}</small><strong>{item.title}</strong><p>{item.description}</p>{item.expectedImpact && <em>预期：{item.expectedImpact}</em>}{item.location && <button type="button" disabled={!canNavigate} onClick={() => onOpenLocation(item.location!)}>打开位置 <ArrowIcon /></button>}</div></article>)}</div>
  </section>;
}

function severityLabel(value: PerformanceBottleneck['severity']) { return value === 'critical' ? '严重' : value === 'warning' ? '警告' : '提示'; }
function locationSuffix(location: SourceLocation) { return [location.symbol, location.line ? `第 ${location.line} 行` : undefined].filter(Boolean).join(' · ') || '打开源码位置'; }

