use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;

use serde::Deserialize;
use serde::Serialize;

const VERSION: u32 = 1;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CollaborationRole {
    Owner,
    Maintainer,
    Contributor,
    Viewer,
    Approver,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum RemoteTaskStatus {
    RuntimeRequired,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SharedApprovalStatus {
    Pending,
    Approved,
    Rejected,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TeamWorkspace {
    pub id: String,
    pub name: String,
    pub enterprise_runtime_enabled: bool,
    pub created_at: i64,
    pub updated_at: i64,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TeamMember {
    pub id: String,
    pub team_id: String,
    pub actor_id: String,
    pub role: CollaborationRole,
    pub created_at: i64,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RemoteTask {
    pub id: String,
    pub team_id: String,
    pub thread_id: String,
    pub requested_by: String,
    pub runtime_description: String,
    pub status: RemoteTaskStatus,
    pub created_at: i64,
    pub updated_at: i64,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SharedApproval {
    pub id: String,
    pub team_id: String,
    pub thread_id: String,
    pub requested_by: String,
    pub summary: String,
    pub status: SharedApprovalStatus,
    pub resolved_by: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CollaborationAuditEvent {
    pub id: String,
    pub team_id: String,
    pub actor_id: String,
    pub action: String,
    pub target_id: String,
    pub occurred_at: i64,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CollaborationState {
    pub version: u32,
    #[serde(default)]
    pub teams: BTreeMap<String, TeamWorkspace>,
    #[serde(default)]
    pub members: BTreeMap<String, TeamMember>,
    #[serde(default)]
    pub remote_tasks: BTreeMap<String, RemoteTask>,
    #[serde(default)]
    pub approvals: BTreeMap<String, SharedApproval>,
    #[serde(default)]
    pub audit: Vec<CollaborationAuditEvent>,
}

impl Default for CollaborationState {
    fn default() -> Self {
        Self {
            version: VERSION,
            teams: BTreeMap::new(),
            members: BTreeMap::new(),
            remote_tasks: BTreeMap::new(),
            approvals: BTreeMap::new(),
            audit: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CollaborationError {
    TeamNotFound,
    MemberNotFound,
    PermissionDenied,
    EnterpriseRuntimeRequired,
    InvalidInput(&'static str),
}

impl CollaborationState {
    pub fn create_team(
        &mut self,
        team: TeamWorkspace,
        owner_actor_id: String,
    ) -> Result<(), CollaborationError> {
        if team.id.trim().is_empty() || team.name.trim().is_empty() {
            return Err(CollaborationError::InvalidInput(
                "team id and name are required",
            ));
        }
        if self.teams.contains_key(&team.id) {
            return Err(CollaborationError::InvalidInput("team already exists"));
        }
        let team_id = team.id.clone();
        self.teams.insert(team_id.clone(), team);
        self.members.insert(
            format!("{team_id}:{owner_actor_id}"),
            TeamMember {
                id: format!("{team_id}:{owner_actor_id}"),
                team_id: team_id.clone(),
                actor_id: owner_actor_id.clone(),
                role: CollaborationRole::Owner,
                created_at: now(),
            },
        );
        self.audit(&team_id, owner_actor_id, "teamCreated", &team_id);
        Ok(())
    }
    pub fn add_member(
        &mut self,
        team_id: &str,
        actor_id: &str,
        member: TeamMember,
    ) -> Result<(), CollaborationError> {
        self.require_runtime_role(
            team_id,
            actor_id,
            &[CollaborationRole::Owner, CollaborationRole::Maintainer],
        )?;
        if member.team_id != team_id {
            return Err(CollaborationError::InvalidInput("member team mismatch"));
        }
        self.members.insert(member.id.clone(), member.clone());
        self.audit(team_id, actor_id.to_owned(), "memberAdded", &member.id);
        Ok(())
    }
    pub fn request_remote_task(&mut self, task: RemoteTask) -> Result<(), CollaborationError> {
        self.require_runtime_role(
            &task.team_id,
            &task.requested_by,
            &[
                CollaborationRole::Owner,
                CollaborationRole::Maintainer,
                CollaborationRole::Contributor,
            ],
        )?;
        if task.runtime_description.trim().is_empty() {
            return Err(CollaborationError::InvalidInput(
                "runtime description is required",
            ));
        }
        let team_id = task.team_id.clone();
        let actor = task.requested_by.clone();
        let id = task.id.clone();
        self.remote_tasks.insert(id.clone(), task);
        self.audit(&team_id, actor, "remoteTaskRequested", &id);
        Ok(())
    }
    pub fn request_approval(&mut self, approval: SharedApproval) -> Result<(), CollaborationError> {
        self.require_runtime_role(
            &approval.team_id,
            &approval.requested_by,
            &[
                CollaborationRole::Owner,
                CollaborationRole::Maintainer,
                CollaborationRole::Contributor,
            ],
        )?;
        let team = approval.team_id.clone();
        let actor = approval.requested_by.clone();
        let id = approval.id.clone();
        self.approvals.insert(id.clone(), approval);
        self.audit(&team, actor, "approvalRequested", &id);
        Ok(())
    }
    pub fn resolve_approval(
        &mut self,
        team_id: &str,
        actor_id: &str,
        approval_id: &str,
        approved: bool,
        at: i64,
    ) -> Result<(), CollaborationError> {
        self.require_runtime_role(
            team_id,
            actor_id,
            &[
                CollaborationRole::Owner,
                CollaborationRole::Maintainer,
                CollaborationRole::Approver,
            ],
        )?;
        let approval = self
            .approvals
            .get_mut(approval_id)
            .ok_or(CollaborationError::InvalidInput("approval not found"))?;
        if approval.team_id != team_id || approval.status != SharedApprovalStatus::Pending {
            return Err(CollaborationError::InvalidInput(
                "approval is not pending for team",
            ));
        }
        approval.status = if approved {
            SharedApprovalStatus::Approved
        } else {
            SharedApprovalStatus::Rejected
        };
        approval.resolved_by = Some(actor_id.to_owned());
        approval.updated_at = at;
        self.audit(
            team_id,
            actor_id.to_owned(),
            "approvalResolved",
            approval_id,
        );
        Ok(())
    }
    fn require_runtime_role(
        &self,
        team: &str,
        actor: &str,
        roles: &[CollaborationRole],
    ) -> Result<(), CollaborationError> {
        if !self
            .teams
            .get(team)
            .ok_or(CollaborationError::TeamNotFound)?
            .enterprise_runtime_enabled
        {
            return Err(CollaborationError::EnterpriseRuntimeRequired);
        }
        self.require_role(team, actor, roles)
    }
    fn require_role(
        &self,
        team: &str,
        actor: &str,
        roles: &[CollaborationRole],
    ) -> Result<(), CollaborationError> {
        let member = self
            .members
            .values()
            .find(|member| member.team_id == team && member.actor_id == actor)
            .ok_or(CollaborationError::MemberNotFound)?;
        if roles.contains(&member.role) {
            Ok(())
        } else {
            Err(CollaborationError::PermissionDenied)
        }
    }
    fn audit(&mut self, team_id: &str, actor_id: String, action: &str, target_id: &str) {
        self.audit.push(CollaborationAuditEvent {
            id: format!("{team_id}:{target_id}:{}", now()),
            team_id: team_id.to_owned(),
            actor_id,
            action: action.to_owned(),
            target_id: target_id.to_owned(),
            occurred_at: now(),
        })
    }
}

#[derive(Debug, Clone)]
pub struct CollaborationStore {
    path: PathBuf,
}
impl CollaborationStore {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }
    pub fn load(&self) -> io::Result<CollaborationState> {
        match fs::read(&self.path) {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error)),
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                Ok(CollaborationState::default())
            }
            Err(error) => Err(error),
        }
    }
    pub fn save(&self, state: &CollaborationState) -> io::Result<()> {
        let parent = self.path.parent().ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                "collaboration state path has no parent",
            )
        })?;
        fs::create_dir_all(parent)?;
        let temporary = self.path.with_extension("json.tmp");
        fs::write(
            &temporary,
            serde_json::to_vec_pretty(state).map_err(io::Error::other)?,
        )?;
        fs::rename(temporary, &self.path)
    }
    pub fn path(&self) -> &Path {
        &self.path
    }
}
fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or_default()
}
