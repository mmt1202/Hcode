import { formatBytes, formatEta, formatSpeed } from './formatters';
import type { UpdateDownloadProgress } from './types';

interface UpdateProgressProps {
  progress?: UpdateDownloadProgress;
  paused: boolean;
  canPause: boolean;
  canResume: boolean;
  pauseReason?: string;
  resumeReason?: string;
  busy: boolean;
  onPause: () => void;
  onResume: () => void;
}

export function UpdateProgress({
  progress,
  paused,
  canPause,
  canResume,
  pauseReason,
  resumeReason,
  busy,
  onPause,
  onResume,
}: UpdateProgressProps) {
  const percent = progress?.percent;
  const knownPercent = percent !== undefined && Number.isFinite(percent);
  const safePercent = knownPercent ? Math.max(0, Math.min(100, percent)) : undefined;
  const transferred = formatBytes(progress?.transferredBytes);
  const total = formatBytes(progress?.totalBytes);
  const speed = formatSpeed(progress?.bytesPerSecond);
  const eta = formatEta(progress?.etaSeconds);

  return (
    <section className="hcode-update-progress-card" aria-live="polite">
      <div className="hcode-update-progress-heading">
        <div>
          <span className={`hcode-update-pulse ${paused ? 'paused' : ''}`} />
          <strong>{paused ? '下载已暂停' : '正在下载更新'}</strong>
        </div>
        {knownPercent && <b>{safePercent?.toFixed(safePercent < 10 ? 1 : 0)}%</b>}
      </div>
      <div
        className={`hcode-update-progress-track ${knownPercent ? '' : 'indeterminate'} ${paused ? 'paused' : ''}`}
        role="progressbar"
        aria-label="更新下载进度"
        aria-valuemin={knownPercent ? 0 : undefined}
        aria-valuemax={knownPercent ? 100 : undefined}
        aria-valuenow={safePercent}
      >
        <i style={knownPercent ? { width: `${safePercent}%` } : undefined} />
      </div>
      <div className="hcode-update-progress-meta">
        <span>{transferred && total ? `${transferred} / ${total}` : transferred ?? 'Runtime 未报告下载大小'}</span>
        <span>{[speed, eta].filter(Boolean).join(' · ') || '等待 Runtime 进度数据'}</span>
      </div>
      <div className="hcode-update-progress-actions">
        {paused ? (
          <button
            className="hcode-update-button primary"
            disabled={!canResume || busy}
            title={resumeReason}
            onClick={onResume}
          >
            {busy ? '继续中…' : '继续下载'}
          </button>
        ) : (
          <button
            className="hcode-update-button quiet"
            disabled={!canPause || busy}
            title={pauseReason}
            onClick={onPause}
          >
            {busy ? '暂停中…' : '暂停下载'}
          </button>
        )}
      </div>
    </section>
  );
}

