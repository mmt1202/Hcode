import type { ScheduleRecord } from './types';

interface DeleteScheduleDialogProps {
  schedule: ScheduleRecord;
  busy: boolean;
  onCancel(): void;
  onConfirm(): void;
}

export function DeleteScheduleDialog({ schedule, busy, onCancel, onConfirm }: DeleteScheduleDialogProps) {
  return (
    <div className="scheduler-overlay centered" onMouseDown={onCancel}>
      <div className="scheduler-confirm" role="alertdialog" aria-modal="true" aria-labelledby="scheduler-delete-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="scheduler-confirm-mark">!</div>
        <span className="scheduler-eyebrow">DESTRUCTIVE ACTION</span>
        <h2 id="scheduler-delete-title">删除“{schedule.name}”？</h2>
        <p>Runtime 中保存的计划配置将被移除。已有运行历史是否保留由后端策略决定，此操作无法从客户端撤销。</p>
        <footer>
          <button className="scheduler-button subtle" onClick={onCancel}>取消</button>
          <button className="scheduler-button danger" disabled={busy} onClick={onConfirm}>{busy ? '删除中…' : '确认删除'}</button>
        </footer>
      </div>
    </div>
  );
}

