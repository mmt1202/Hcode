import { useMemo, useState } from 'react';
import { BranchIcon, CheckIcon, CommitIcon, FileIcon, MinusIcon, PlusIcon, SearchIcon, WarningIcon } from './icons';
import type { GitBranchSwitchInput, GitChangeArea, GitChangeFile, GitCommitInput, GitRepositoryState, GitReviewCapabilities } from './types';

interface ChangesPanelProps {
  repository: GitRepositoryState;
  capabilities: GitReviewCapabilities;
  activeFileId: string | null;
  selectedFileIds: ReadonlySet<string>;
  busy?: boolean;
  onSelectFile(id: string): void;
  onToggleFile(id: string): void;
  onSelectArea(files: GitChangeFile[]): void;
  onStage(ids: string[]): Promise<unknown> | unknown;
  onUnstage(ids: string[]): Promise<unknown> | unknown;
  onCommit(input: GitCommitInput): Promise<unknown> | unknown;
  onSwitchBranch(input: GitBranchSwitchInput): Promise<unknown> | unknown;
  onUnsupported(capability: 'stage' | 'commit' | 'branches'): void;
}

const AREA_ORDER: GitChangeArea[] = ['conflicted', 'staged', 'unstaged', 'untracked'];
const AREA_LABELS: Record<GitChangeArea, string> = {
  conflicted: '冲突',
  staged: '已暂存',
  unstaged: '变更',
  untracked: '未跟踪',
};

function ChangeGlyph({ file }: { file: GitChangeFile }) {
  const label = file.kind === 'added' || file.kind === 'untracked' ? 'A' : file.kind === 'deleted' ? 'D' : file.kind === 'renamed' ? 'R' : file.kind === 'conflicted' ? '!' : 'M';
  return <span className="grm-change-glyph" data-kind={file.kind}>{label}</span>;
}

export function ChangesPanel(props: ChangesPanelProps) {
  const { repository, capabilities, selectedFileIds, activeFileId } = props;
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [description, setDescription] = useState('');
  const [amend, setAmend] = useState(false);
  const [signoff, setSignoff] = useState(false);
  const [branchOpen, setBranchOpen] = useState(false);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = useMemo(() => repository.changes.filter((file) => !normalizedQuery || file.path.toLocaleLowerCase().includes(normalizedQuery)), [normalizedQuery, repository.changes]);
  const grouped = useMemo(() => AREA_ORDER.map((area) => ({ area, files: filtered.filter((file) => file.area === area) })).filter((group) => group.files.length), [filtered]);
  const selected = repository.changes.filter((file) => selectedFileIds.has(file.id));
  const selectedStaged = selected.filter((file) => file.area === 'staged');
  const selectedUnstaged = selected.filter((file) => file.area !== 'staged' && file.area !== 'conflicted');
  const stagedCount = repository.changes.filter((file) => file.area === 'staged').length;

  const commit = async () => {
    if (!capabilities.commit) return props.onUnsupported('commit');
    if (!message.trim() || stagedCount === 0) return;
    await props.onCommit({ message: message.trim(), description: description.trim() || undefined, amend, signoff });
    setMessage('');
    setDescription('');
    setAmend(false);
  };

  const switchBranch = async (branch: string) => {
    setBranchOpen(false);
    if (!capabilities.branches) return props.onUnsupported('branches');
    if (branch !== repository.currentBranch) await props.onSwitchBranch({ branch });
  };

  return <aside className="grm-changes" aria-label="Git 变更">
    <div className="grm-branch-picker">
      <button type="button" className="grm-branch-picker__trigger" aria-expanded={branchOpen} onClick={() => setBranchOpen((value) => !value)} disabled={props.busy}>
        <BranchIcon /><span>{repository.currentBranch ?? 'detached HEAD'}</span><small>{repository.ahead ? `${repository.ahead}↑` : ''}{repository.behind ? ` ${repository.behind}↓` : ''}</small>
      </button>
      {branchOpen ? <div className="grm-branch-menu" role="menu">
        <div className="grm-branch-menu__title">切换分支</div>
        {repository.branches.length ? repository.branches.map((branch) => <button type="button" role="menuitem" key={branch.name} data-active={branch.name === repository.currentBranch || undefined} onClick={() => void switchBranch(branch.name)}>
          <span>{branch.name === repository.currentBranch ? <CheckIcon /> : <BranchIcon />}</span><strong>{branch.name}</strong>{branch.remote ? <em>远程</em> : null}
        </button>) : <div className="grm-menu-empty">Runtime 未返回可用分支</div>}
        {!capabilities.branches ? <div className="grm-capability-note"><WarningIcon />当前 Runtime 不支持切换分支</div> : null}
      </div> : null}
    </div>

    <label className="grm-change-search"><SearchIcon /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="筛选变更文件" /><kbd>{filtered.length}</kbd></label>

    <div className="grm-change-scroll">
      {grouped.length ? grouped.map(({ area, files }) => {
        const everySelected = files.every((file) => selectedFileIds.has(file.id));
        return <section className="grm-change-group" key={area} data-area={area}>
          <header>
            <button type="button" className="grm-check" data-checked={everySelected || undefined} onClick={() => props.onSelectArea(files)} aria-label={`选择${AREA_LABELS[area]}文件`}>{everySelected ? <CheckIcon /> : null}</button>
            <strong>{AREA_LABELS[area]}</strong><span>{files.length}</span>
            {area === 'staged' ? <button type="button" onClick={() => capabilities.stage ? props.onUnstage(files.map((file) => file.id)) : props.onUnsupported('stage')} disabled={props.busy} title="全部取消暂存"><MinusIcon /></button> : area !== 'conflicted' ? <button type="button" onClick={() => capabilities.stage ? props.onStage(files.map((file) => file.id)) : props.onUnsupported('stage')} disabled={props.busy} title="全部暂存"><PlusIcon /></button> : null}
          </header>
          {files.map((file) => <div className="grm-change-row" data-active={activeFileId === file.id || undefined} key={file.id}>
            <button type="button" className="grm-check" data-checked={selectedFileIds.has(file.id) || undefined} onClick={() => props.onToggleFile(file.id)} aria-label={`选择 ${file.path}`}>{selectedFileIds.has(file.id) ? <CheckIcon /> : null}</button>
            <button type="button" className="grm-change-row__file" onClick={() => props.onSelectFile(file.id)} title={file.path}><FileIcon /><span><strong>{file.path.split(/[\\/]/).pop()}</strong><small>{file.path}</small></span></button>
            <span className="grm-change-row__stats"><i>+{file.additions}</i><b>−{file.deletions}</b></span><ChangeGlyph file={file} />
          </div>)}
        </section>;
      }) : <div className="grm-empty"><CheckIcon /><strong>{repository.changes.length ? '没有匹配的文件' : '工作区没有变更'}</strong><span>{repository.changes.length ? '请调整筛选条件' : '当前仓库与 HEAD 保持一致'}</span></div>}
    </div>

    {selectedUnstaged.length || selectedStaged.length ? <div className="grm-selection-bar">
      <span>已选择 {selected.length}</span>
      {selectedUnstaged.length ? <button type="button" onClick={() => capabilities.stage ? props.onStage(selectedUnstaged.map((file) => file.id)) : props.onUnsupported('stage')} disabled={props.busy}><PlusIcon />暂存</button> : null}
      {selectedStaged.length ? <button type="button" onClick={() => capabilities.stage ? props.onUnstage(selectedStaged.map((file) => file.id)) : props.onUnsupported('stage')} disabled={props.busy}><MinusIcon />取消暂存</button> : null}
    </div> : null}

    <form className="grm-commit" onSubmit={(event) => { event.preventDefault(); void commit(); }}>
      <div className="grm-commit__heading"><span><CommitIcon />提交</span><em>{stagedCount} 个已暂存</em></div>
      <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="提交信息" aria-label="提交信息" />
      <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="可选的详细说明" rows={2} aria-label="提交说明" />
      <div className="grm-commit__options">
        <label><input type="checkbox" checked={amend} onChange={(event) => setAmend(event.target.checked)} />修订上次提交</label>
        <label><input type="checkbox" checked={signoff} onChange={(event) => setSignoff(event.target.checked)} />Sign-off</label>
      </div>
      <button type="submit" className="grm-primary" disabled={props.busy || !message.trim() || stagedCount === 0}>{props.busy ? '处理中…' : '创建提交'}</button>
      {!capabilities.commit ? <div className="grm-capability-note"><WarningIcon />当前 Runtime 不支持创建提交</div> : null}
    </form>
  </aside>;
}

