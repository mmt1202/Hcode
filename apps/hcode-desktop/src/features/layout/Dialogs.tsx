import { FolderPlus, X } from "lucide-react";
import { useState } from "react";

interface CreateProjectDialogProps {
  onClose: () => void;
  onConfirm: (name: string, path: string) => void;
}

export function CreateProjectDialog({ onClose, onConfirm }: CreateProjectDialogProps) {
  const [name, setName] = useState("");
  const [path, setPath] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("项目名称不能为空");
      return;
    }

    if (!path.trim()) {
      setError("项目路径不能为空");
      return;
    }

    onConfirm(name.trim(), path.trim());
  };

  const handleBrowse = async () => {
    // 调用 Electron 文件选择对话框
    try {
      const result = await window.hcodeDesktop?.selectWorkspaceDirectory();
      if (result) {
        setPath(result);
        // 如果名称为空，使用文件夹名称
        if (!name.trim()) {
          const folderName = result.split(/[\\/]/).filter(Boolean).pop() || "";
          setName(folderName);
        }
      }
    } catch (err) {
      setError("选择目录失败");
    }
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog-container" onClick={(e) => e.stopPropagation()}>
        <header className="dialog-header">
          <FolderPlus size={20} />
          <h2>创建新项目</h2>
          <button className="dialog-close" onClick={onClose} type="button">
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="dialog-body">
            {error && <div className="dialog-error">{error}</div>}

            <div className="form-field">
              <label htmlFor="project-name">项目名称</label>
              <input
                autoFocus
                id="project-name"
                onChange={(e) => setName(e.target.value)}
                placeholder="输入项目名称"
                type="text"
                value={name}
              />
            </div>

            <div className="form-field">
              <label htmlFor="project-path">项目路径</label>
              <div className="form-field-with-button">
                <input
                  id="project-path"
                  onChange={(e) => setPath(e.target.value)}
                  placeholder="选择项目目录"
                  type="text"
                  value={path}
                />
                <button onClick={handleBrowse} type="button">
                  浏览
                </button>
              </div>
            </div>
          </div>

          <footer className="dialog-footer">
            <button className="dialog-button dialog-button--secondary" onClick={onClose} type="button">
              取消
            </button>
            <button className="dialog-button dialog-button--primary" type="submit">
              创建项目
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

interface RenameDialogProps {
  title: string;
  currentName: string;
  onClose: () => void;
  onConfirm: (newName: string) => void;
}

export function RenameDialog({ title, currentName, onClose, onConfirm }: RenameDialogProps) {
  const [name, setName] = useState(currentName);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("名称不能为空");
      return;
    }

    if (name.trim() === currentName) {
      onClose();
      return;
    }

    onConfirm(name.trim());
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog-container dialog-container--small" onClick={(e) => e.stopPropagation()}>
        <header className="dialog-header">
          <h2>{title}</h2>
          <button className="dialog-close" onClick={onClose} type="button">
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="dialog-body">
            {error && <div className="dialog-error">{error}</div>}

            <div className="form-field">
              <label htmlFor="rename-input">新名称</label>
              <input
                autoFocus
                id="rename-input"
                onChange={(e) => setName(e.target.value)}
                onFocus={(e) => e.target.select()}
                type="text"
                value={name}
              />
            </div>
          </div>

          <footer className="dialog-footer">
            <button className="dialog-button dialog-button--secondary" onClick={onClose} type="button">
              取消
            </button>
            <button className="dialog-button dialog-button--primary" type="submit">
              确定
            </button>
          </footer>
        </form>
      </div>
    </div>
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("对话名称不能为空");
      return;
    }

    if (!selectedProject) {
      setError("请选择一个项目");
      return;
    }

    onConfirm(name.trim(), selectedProject);
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog-container" onClick={(e) => e.stopPropagation()}>
        <header className="dialog-header">
          <h2>创建新对话</h2>
          <button className="dialog-close" onClick={onClose} type="button">
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="dialog-body">
            {error && <div className="dialog-error">{error}</div>}

            <div className="form-field">
              <label htmlFor="thread-name">对话名称</label>
              <input
                autoFocus
                id="thread-name"
                onChange={(e) => setName(e.target.value)}
                placeholder="输入对话名称"
                type="text"
                value={name}
              />
            </div>

            <div className="form-field">
              <label htmlFor="thread-project">归属项目</label>
              <select
                id="thread-project"
                onChange={(e) => setSelectedProject(e.target.value)}
                value={selectedProject}
              >
                {projects.map((project) => (
                  <option key={project.cwd} value={project.cwd}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <footer className="dialog-footer">
            <button className="dialog-button dialog-button--secondary" onClick={onClose} type="button">
              取消
            </button>
            <button className="dialog-button dialog-button--primary" type="submit">
              创建对话
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
