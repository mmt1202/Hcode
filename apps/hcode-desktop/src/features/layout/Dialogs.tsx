import { AlertTriangle, FolderCog, FolderOpen, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function DialogShell({ children, labelledBy, onClose, size = "small" }: {
  children: React.ReactNode;
  labelledBy: string;
  onClose: () => void;
  size?: "small" | "medium";
}) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="dialog-overlay dialog-overlay--compact" onMouseDown={onClose} role="presentation">
      <div
        aria-labelledby={labelledBy}
        aria-modal="true"
        className={`dialog-container dialog-container--${size}`}
        onMouseDown={(event) => event.stopPropagation()}
        ref={surfaceRef}
        role="dialog"
      >
        {children}
      </div>
    </div>
  );
}

function DialogCloseButton({ onClose }: { onClose: () => void }) {
  return <button aria-label="关闭" className="dialog-close" onClick={onClose} type="button"><X size={15} /></button>;
}

interface RenameDialogProps {
  title: string;
  currentName: string;
  description?: string;
  onClose: () => void;
  onConfirm: (newName: string) => void;
}

export function RenameDialog({ title, currentName, description, onClose, onConfirm }: RenameDialogProps) {
  const [name, setName] = useState(currentName);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = name.trim();
    if (!normalized) {
      setError("名称不能为空");
      return;
    }
    if (normalized === currentName) {
      onClose();
      return;
    }
    onConfirm(normalized);
  };

  return (
    <DialogShell labelledBy="rename-dialog-title" onClose={onClose}>
      <header className="dialog-header">
        <div><h2 id="rename-dialog-title">{title}</h2>{description ? <p>{description}</p> : null}</div>
        <DialogCloseButton onClose={onClose} />
      </header>
      <form onSubmit={handleSubmit}>
        <div className="dialog-body">
          {error ? <div className="dialog-error">{error}</div> : null}
          <label className="form-field" htmlFor="rename-input"><span>显示名称</span><input autoFocus id="rename-input" maxLength={80} onChange={(event) => setName(event.target.value)} onFocus={(event) => event.target.select()} type="text" value={name} /></label>
        </div>
        <footer className="dialog-footer">
          <button className="dialog-button dialog-button--secondary" onClick={onClose} type="button">取消</button>
          <button className="dialog-button dialog-button--primary" type="submit">保存</button>
        </footer>
      </form>
    </DialogShell>
  );
}

interface CreateThreadDialogProps {
  projects: Array<{ cwd: string; name: string }>;
  defaultProject?: string;
  onClose: () => void;
  onConfirm: (name: string, projectCwd: string) => void;
}

export function CreateThreadDialog({ projects, defaultProject, onClose, onConfirm }: CreateThreadDialogProps) {
  const [name, setName] = useState("");
  const [selectedProject, setSelectedProject] = useState(defaultProject || projects[0]?.cwd || "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalizedName = name.trim();
    if (!normalizedName) {
      setError("请输入会话名称");
      return;
    }
    if (!selectedProject) {
      setError("请选择项目");
      return;
    }
    onConfirm(normalizedName, selectedProject);
  };

  return (
    <DialogShell labelledBy="create-thread-dialog-title" onClose={onClose}>
      <header className="dialog-header">
        <div><h2 id="create-thread-dialog-title">新建会话</h2><p>在所选项目中创建一个新的任务上下文。</p></div>
        <DialogCloseButton onClose={onClose} />
      </header>
      <form onSubmit={handleSubmit}>
        <div className="dialog-body">
          {error ? <div className="dialog-error">{error}</div> : null}
          <label className="form-field" htmlFor="thread-name"><span>会话名称</span><input autoFocus id="thread-name" maxLength={100} onChange={(event) => setName(event.target.value)} placeholder="例如：修复登录接口超时" type="text" value={name} /></label>
          <label className="form-field" htmlFor="thread-project"><span>归属项目</span><select id="thread-project" onChange={(event) => setSelectedProject(event.target.value)} value={selectedProject}>{projects.map((project) => <option key={project.cwd} value={project.cwd}>{project.name}</option>)}</select></label>
        </div>
        <footer className="dialog-footer">
          <button className="dialog-button dialog-button--secondary" onClick={onClose} type="button">取消</button>
          <button className="dialog-button dialog-button--primary" type="submit">创建</button>
        </footer>
      </form>
    </DialogShell>
  );
}

export function ProjectSettingsDialog({ cwd, currentName, folderName, onClose, onRemove, onReveal, onSave }: {
  cwd: string;
  currentName: string;
  folderName: string;
  onClose: () => void;
  onRemove: () => void;
  onReveal: () => void;
  onSave: (displayName: string) => void;
}) {
  const [displayName, setDisplayName] = useState(currentName);
  return (
    <DialogShell labelledBy="project-settings-dialog-title" onClose={onClose} size="medium">
      <header className="dialog-header">
        <span className="dialog-header-icon"><FolderCog size={17} /></span>
        <div><h2 id="project-settings-dialog-title">项目设置</h2><p>管理 HCode 中的显示信息，不修改磁盘目录。</p></div>
        <DialogCloseButton onClose={onClose} />
      </header>
      <div className="dialog-body">
        <label className="form-field" htmlFor="project-display-name"><span>显示名称</span><input autoFocus id="project-display-name" maxLength={80} onChange={(event) => setDisplayName(event.target.value)} value={displayName} /></label>
        <div className="project-settings-path"><span>本地路径</span><code title={cwd}>{cwd}</code><button onClick={onReveal} type="button"><FolderOpen size={14} />打开</button></div>
        {displayName.trim() !== folderName ? <p className="dialog-hint">磁盘文件夹名称仍为 <strong>{folderName}</strong>。</p> : null}
      </div>
      <footer className="dialog-footer dialog-footer--split">
        <button className="dialog-button dialog-button--danger" onClick={onRemove} type="button">从列表移除</button>
        <div><button className="dialog-button dialog-button--secondary" onClick={onClose} type="button">取消</button><button className="dialog-button dialog-button--primary" disabled={!displayName.trim()} onClick={() => onSave(displayName.trim())} type="button">保存</button></div>
      </footer>
    </DialogShell>
  );
}

export function ConfirmDialog({ confirmLabel = "确定", description, onCancel, onConfirm, title }: {
  confirmLabel?: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
}) {
  return (
    <DialogShell labelledBy="confirm-dialog-title" onClose={onCancel}>
      <header className="dialog-header dialog-header--warning">
        <span className="dialog-header-icon"><AlertTriangle size={17} /></span>
        <div><h2 id="confirm-dialog-title">{title}</h2><p>{description}</p></div>
        <DialogCloseButton onClose={onCancel} />
      </header>
      <footer className="dialog-footer">
        <button className="dialog-button dialog-button--secondary" onClick={onCancel} type="button">取消</button>
        <button className="dialog-button dialog-button--danger" onClick={onConfirm} type="button">{confirmLabel}</button>
      </footer>
    </DialogShell>
  );
}
