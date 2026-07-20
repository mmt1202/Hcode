import type { TaskActivity } from "./taskActivity";

export function TaskStateDot({ activity }: { activity: TaskActivity }) {
  return <span aria-label={activity.label} className={`task-state-dot task-state-${activity.kind}`} role="img" />;
}
