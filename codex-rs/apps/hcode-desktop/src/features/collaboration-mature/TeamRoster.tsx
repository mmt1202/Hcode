import type {
  CollaborationCapability,
  MemberPresence,
  SharedProjectRecord,
  TeamMemberRecord,
  TeamRole,
} from './types';

const PRESENCE_LABEL: Record<MemberPresence, string> = {
  online: '在线',
  away: '离开',
  offline: '离线',
  unknown: '状态未提供',
};

const ROLE_LABEL: Record<TeamRole, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '成员',
  viewer: '访客',
};

const PERMISSION_LABEL: Record<SharedProjectRecord['permission'], string> = {
  owner: '所有者',
  edit: '可编辑',
  comment: '可评论',
  view: '只读',
};

interface TeamRosterProps {
  members: TeamMemberRecord[];
  projects: SharedProjectRecord[];
  currentMemberId?: string;
  changeRoleCapability: CollaborationCapability;
  busyMemberId?: string;
  onChangeRole(memberId: string, role: TeamRole): void;
}

export function TeamRoster({
  members,
  projects,
  currentMemberId,
  changeRoleCapability,
  busyMemberId,
  onChangeRole,
}: TeamRosterProps) {
  return (
    <aside className="collab-team-pane">
      <section className="collab-team-section">
        <div className="collab-section-heading">
          <div><span className="collab-kicker">TEAM</span><h3>成员与角色</h3></div>
          <span>{members.length}</span>
        </div>
        <div className="collab-member-list">
          {members.map((member) => (
            <article className="collab-member" key={member.id}>
              <div className="collab-avatar">
                {member.avatarUrl ? <img src={member.avatarUrl} alt="" /> : member.displayName.slice(0, 2).toUpperCase()}
                <i className={member.presence} title={PRESENCE_LABEL[member.presence]} />
              </div>
              <div className="collab-member-copy">
                <strong>{member.displayName}{member.id === currentMemberId && <small>你</small>}</strong>
                <span title={member.email}>{member.email ?? PRESENCE_LABEL[member.presence]}</span>
              </div>
              <select
                value={member.role}
                aria-label={`修改 ${member.displayName} 的角色`}
                disabled={
                  member.readonly ||
                  member.role === 'owner' ||
                  busyMemberId === member.id ||
                  !changeRoleCapability.available
                }
                title={changeRoleCapability.available ? ROLE_LABEL[member.role] : changeRoleCapability.reason}
                onChange={(event) => onChangeRole(member.id, event.target.value as TeamRole)}
              >
                <option value="admin">管理员</option>
                <option value="member">成员</option>
                <option value="viewer">访客</option>
                {member.role === 'owner' && <option value="owner">所有者</option>}
              </select>
            </article>
          ))}
          {members.length === 0 && <p className="collab-inline-empty">Runtime 尚未返回团队成员。</p>}
        </div>
        {!changeRoleCapability.available && (
          <div className="collab-permission-note">
            <span aria-hidden="true">◇</span>
            <p><strong>角色管理不可用</strong>{changeRoleCapability.reason ?? '当前 Runtime 未提供角色修改能力。'}</p>
          </div>
        )}
      </section>
      <section className="collab-team-section projects">
        <div className="collab-section-heading">
          <div><span className="collab-kicker">SHARED SCOPE</span><h3>共享项目</h3></div>
          <span>{projects.length}</span>
        </div>
        <div className="collab-project-list">
          {projects.map((project) => (
            <article key={project.id} className="collab-project-card">
              <div className="collab-project-mark" aria-hidden="true">⌑</div>
              <div>
                <strong>{project.name}</strong>
                <p>{project.repository ?? project.branch ?? '远程共享工作区'}</p>
                <footer>
                  <span>{PERMISSION_LABEL[project.permission]}</span>
                  {project.memberCount != null && <span>{project.memberCount} 位成员</span>}
                  {project.taskCount != null && <span>{project.taskCount} 个任务</span>}
                </footer>
              </div>
            </article>
          ))}
          {projects.length === 0 && <p className="collab-inline-empty">Runtime 尚未返回共享项目。</p>}
        </div>
      </section>
    </aside>
  );
}

export { PRESENCE_LABEL, ROLE_LABEL };

