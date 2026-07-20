import { BranchIcon, ChevronIcon, CommitIcon, PullRequestIcon, WarningIcon } from './icons';
import type { GitRepositoryState } from './types';

interface RepositorySidebarProps {
  repositories: GitRepositoryState[];
  activeId: string | null;
  pullRequestNumber?: number;
  onSelect(id: string): void;
}

function repositoryStatus(repository: GitRepositoryState) {
  const conflicts = repository.changes.filter((change) => change.area === 'conflicted').length;
  if (repository.error) return { tone: 'danger', label: '状态异常' };
  if (conflicts) return { tone: 'warning', label: `${conflicts} 个冲突` };
  if (repository.rebasing) return { tone: 'warning', label: '正在变基' };
  if (repository.merging) return { tone: 'warning', label: '正在合并' };
  if (repository.changes.length) return { tone: 'accent', label: `${repository.changes.length} 个变更` };
  return { tone: 'quiet', label: '工作区干净' };
}

export function RepositorySidebar({ repositories, activeId, pullRequestNumber, onSelect }: RepositorySidebarProps) {
  return <aside className="grm-repositories" aria-label="Git 仓库">
    <div className="grm-section-label">仓库</div>
    <div className="grm-repository-list">
      {repositories.map((repository) => {
        const status = repositoryStatus(repository);
        return <button key={repository.id} type="button" className="grm-repository" data-active={activeId === repository.id || undefined} onClick={() => onSelect(repository.id)}>
          <span className="grm-repository__mark"><CommitIcon /></span>
          <span className="grm-repository__body">
            <strong title={repository.rootPath}>{repository.name}</strong>
            <span><BranchIcon />{repository.currentBranch ?? 'detached HEAD'}</span>
          </span>
          <span className="grm-repository__end">
            <em data-tone={status.tone}>{status.label}</em>
            <ChevronIcon />
          </span>
        </button>;
      })}
    </div>
    <div className="grm-repository-meta">
      <div><span>分支同步</span><strong>{repositories.reduce((total, repository) => total + repository.ahead, 0)} ↑ · {repositories.reduce((total, repository) => total + repository.behind, 0)} ↓</strong></div>
      {pullRequestNumber ? <div><span><PullRequestIcon /> Pull Request</span><strong>#{pullRequestNumber}</strong></div> : null}
      {repositories.some((repository) => repository.error) ? <div className="grm-repository-meta__warning"><span><WarningIcon /> Runtime</span><strong>需要处理</strong></div> : null}
    </div>
  </aside>;
}

