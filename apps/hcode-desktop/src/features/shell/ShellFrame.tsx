import type { ReactNode } from "react";

export interface ShellFrameProps {
  inspector?: ReactNode;
  sidebar?: ReactNode;
  statusBar: ReactNode;
  task: ReactNode;
  taskClassName?: string;
  titleBar: ReactNode;
}

export function ShellFrame({
  inspector,
  sidebar,
  statusBar,
  task,
  taskClassName = "",
  titleBar,
}: ShellFrameProps) {
  return (
    <div aria-label="HCode Desktop" className="hcode-shell shell-frame" role="application">
      <div className="shell-frame-titlebar">{titleBar}</div>
      <div className={`hcode-shell-body shell-frame-body${inspector ? "" : " inspector-hidden"}${sidebar ? "" : " sidebar-hidden"}`}>
        {sidebar ? <aside aria-label="项目与任务" className="shell-frame-sidebar">{sidebar}</aside> : null}
        <main aria-label="任务工作区" className={`hcode-workspace shell-frame-task ${taskClassName}`.trim()}>
          {task}
        </main>
        {inspector ? <aside aria-label="HCode Inspector" className="shell-frame-inspector">{inspector}</aside> : null}
      </div>
      <footer aria-label="HCode 状态栏" className="shell-frame-status" role="contentinfo">{statusBar}</footer>
    </div>
  );
}
