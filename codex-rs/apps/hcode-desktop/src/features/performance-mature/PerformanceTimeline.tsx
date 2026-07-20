import { useMemo } from 'react';
import type { PerformanceCategory, PerformanceMetric, PerformanceTimelineEvent, PerformanceTimelinePoint } from './types';

const COLORS = ['#ff5a1f', '#169873', '#367bf5', '#d09a22', '#d84c67', '#7c65d1'];

export function PerformanceTimeline({ metrics, points, events, category }: { metrics: PerformanceMetric[]; points: PerformanceTimelinePoint[]; events: PerformanceTimelineEvent[]; category: PerformanceCategory | 'all' }) {
  const visibleMetrics = useMemo(() => metrics.filter((metric) => (category === 'all' || metric.category === category) && points.some((point) => point.values[metric.id] !== undefined)).slice(0, 6), [category, metrics, points]);
  const bounds = useMemo(() => getBounds(points, visibleMetrics), [points, visibleMetrics]);
  if (!points.length || !visibleMetrics.length) return <section className="perf-panel"><PanelHeading title="指标时间线" meta="Runtime 未返回时间序列" /><div className="perf-empty">完成采样后，真实指标点会显示在这里。</div></section>;
  const start = points[0]?.elapsedMs ?? 0; const end = points[points.length - 1]?.elapsedMs ?? start; const duration = Math.max(1, end - start);
  return <section className="perf-panel perf-timeline-panel"><PanelHeading title="指标时间线" meta={`${points.length} 个采样点`} />
    <div className="perf-chart-legend">{visibleMetrics.map((metric, index) => <span key={metric.id}><i style={{ background: COLORS[index] }} />{metric.label}</span>)}</div>
    <div className="perf-chart"><svg viewBox="0 0 1000 260" preserveAspectRatio="none" role="img" aria-label="性能指标时间线">
      <g className="perf-chart__grid">{[0,1,2,3,4].map((line) => <line key={line} x1="0" x2="1000" y1={20 + line * 52} y2={20 + line * 52} />)}</g>
      {visibleMetrics.map((metric, index) => <path key={metric.id} d={pathFor(points, metric.id, bounds[metric.id], start, duration)} fill="none" stroke={COLORS[index]} strokeWidth="2.4" vectorEffect="non-scaling-stroke" />)}
      {events.filter((event) => !event.category || category === 'all' || event.category === category).map((event) => { const x = ((event.elapsedMs - start) / duration) * 1000; return <g key={event.id} className={`perf-chart__event is-${event.severity || 'info'}`}><line x1={x} x2={x} y1="10" y2="245" /><circle cx={x} cy="12" r="4" /></g>; })}
    </svg><div className="perf-chart__axis"><span>0s</span><span>{formatDuration(duration / 2)}</span><span>{formatDuration(duration)}</span></div></div>
    {events.length > 0 && <div className="perf-event-strip">{events.slice(-5).map((event) => <div key={event.id}><time>{formatOffset(event.elapsedMs - start)}</time><span className={`is-${event.severity || 'info'}`} /> <strong>{event.label}</strong>{event.details && <small>{event.details}</small>}</div>)}</div>}
  </section>;
}

export function PanelHeading({ title, meta }: { title: string; meta?: string }) { return <header className="perf-panel__heading"><h3>{title}</h3>{meta && <span>{meta}</span>}</header>; }

function getBounds(points: PerformanceTimelinePoint[], metrics: PerformanceMetric[]) {
  return Object.fromEntries(metrics.map((metric) => { const values = points.flatMap((point) => point.values[metric.id] === undefined ? [] : [point.values[metric.id]]); const min = Math.min(...values); const max = Math.max(...values); return [metric.id, { min, max: max === min ? min + 1 : max }]; }));
}
function pathFor(points: PerformanceTimelinePoint[], id: string, bound: { min: number; max: number }, start: number, duration: number) {
  let started = false;
  return points.map((point) => { const value = point.values[id]; if (value === undefined) return ''; const x = ((point.elapsedMs - start) / duration) * 1000; const y = 238 - ((value - bound.min) / (bound.max - bound.min)) * 205; const command = started ? 'L' : 'M'; started = true; return `${command}${x.toFixed(1)},${y.toFixed(1)}`; }).filter(Boolean).join(' ');
}
function formatDuration(milliseconds: number) { return milliseconds >= 60000 ? `${(milliseconds / 60000).toFixed(1)}m` : `${(milliseconds / 1000).toFixed(1)}s`; }
function formatOffset(milliseconds: number) { return `+${formatDuration(milliseconds)}`; }
