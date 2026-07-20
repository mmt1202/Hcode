import type { ScheduleRecord } from './types';

interface ScheduleCalendarProps {
  schedules: ScheduleRecord[];
  month: Date;
  onMonthChange(month: Date): void;
  onSelect(schedule: ScheduleRecord): void;
}

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

function dateKey(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calendarDays(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - mondayOffset);
  return Array.from({ length: 42 }, (_, index) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  );
}

function sameDate(left: Date, right: Date): boolean {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate();
}

export function ScheduleCalendar({ schedules, month, onMonthChange, onSelect }: ScheduleCalendarProps) {
  const today = new Date();
  const days = calendarDays(month);
  const schedulesByDay = new Map<string, ScheduleRecord[]>();
  schedules.forEach((schedule) => {
    if (!schedule.nextRunAt) return;
    const key = dateKey(schedule.nextRunAt);
    const existing = schedulesByDay.get(key) ?? [];
    existing.push(schedule);
    schedulesByDay.set(key, existing);
  });

  const shiftMonth = (delta: number) => {
    onMonthChange(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  };

  return (
    <section className="scheduler-calendar" aria-label="计划月历">
      <header className="scheduler-calendar-header">
        <div>
          <span className="scheduler-eyebrow">MONTHLY ORBIT</span>
          <h2>{month.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })}</h2>
        </div>
        <div>
          <button className="scheduler-icon-button" onClick={() => shiftMonth(-1)} aria-label="上个月">‹</button>
          <button className="scheduler-button subtle compact" onClick={() => onMonthChange(new Date(today.getFullYear(), today.getMonth(), 1))}>今天</button>
          <button className="scheduler-icon-button" onClick={() => shiftMonth(1)} aria-label="下个月">›</button>
        </div>
      </header>
      <div className="scheduler-calendar-weekdays">
        {WEEKDAY_LABELS.map((label) => <span key={label}>周{label}</span>)}
      </div>
      <div className="scheduler-calendar-grid">
        {days.map((day) => {
          const key = dateKey(day.getTime());
          const entries = schedulesByDay.get(key) ?? [];
          const outside = day.getMonth() !== month.getMonth();
          return (
            <div key={key} className={`scheduler-calendar-day${outside ? ' outside' : ''}${sameDate(day, today) ? ' today' : ''}`}>
              <span className="scheduler-calendar-date">{day.getDate()}</span>
              <div className="scheduler-calendar-events">
                {entries.slice(0, 3).map((schedule) => (
                  <button key={schedule.id} className={`scheduler-calendar-event ${schedule.lastStatus}`} onClick={() => onSelect(schedule)} title={schedule.name}>
                    <i />
                    <span>{new Date(schedule.nextRunAt!).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
                    <strong>{schedule.name}</strong>
                  </button>
                ))}
                {entries.length > 3 && <small>还有 {entries.length - 3} 项</small>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

