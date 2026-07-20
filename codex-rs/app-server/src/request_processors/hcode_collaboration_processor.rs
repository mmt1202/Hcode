use std::path::PathBuf;

use crate::error_code::internal_error;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeCollaborationApproval;
use codex_app_server_protocol::HcodeCollaborationApprovalCreateParams;
use codex_app_server_protocol::HcodeCollaborationApprovalResolveParams;
use codex_app_server_protocol::HcodeCollaborationApprovalStatus;
use codex_app_server_protocol::HcodeCollaborationAuditEvent;
use codex_app_server_protocol::HcodeCollaborationMember;
use codex_app_server_protocol::HcodeCollaborationMemberAddParams;
use codex_app_server_protocol::HcodeCollaborationReadParams;
use codex_app_server_protocol::HcodeCollaborationReadResponse;
use codex_app_server_protocol::HcodeCollaborationRejection;
use codex_app_server_protocol::HcodeCollaborationRejectionCode;
use codex_app_server_protocol::HcodeCollaborationRemoteTask;
use codex_app_server_protocol::HcodeCollaborationRemoteTaskCreateParams;
use codex_app_server_protocol::HcodeCollaborationRemoteTaskStatus;
use codex_app_server_protocol::HcodeCollaborationRole;
use codex_app_server_protocol::HcodeCollaborationTeam;
use codex_app_server_protocol::HcodeCollaborationTeamCreateParams;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_collaboration::CollaborationError;
use codex_hcode_collaboration::CollaborationRole;
use codex_hcode_collaboration::CollaborationState;
use codex_hcode_collaboration::CollaborationStore;
use codex_hcode_collaboration::RemoteTask;
use codex_hcode_collaboration::RemoteTaskStatus;
use codex_hcode_collaboration::SharedApproval;
use codex_hcode_collaboration::SharedApprovalStatus;
use codex_hcode_collaboration::TeamMember;
use codex_hcode_collaboration::TeamWorkspace;

#[derive(Clone)]
pub(crate) struct HcodeCollaborationRequestProcessor {
    store: CollaborationStore,
}

impl HcodeCollaborationRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        Self {
            store: CollaborationStore::new(
                codex_home.join("hcode").join("collaboration-state.json"),
            ),
        }
    }

    pub(crate) async fn read(
        &self,
        params: HcodeCollaborationReadParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let team_id = params.team_id.clone();
        self.with_state(params.team_id, move |state| {
            if state.teams.contains_key(&team_id) {
                Ok(())
            } else {
                Err(CollaborationError::TeamNotFound)
            }
        })
        .await
    }

    pub(crate) async fn create_team(
        &self,
        params: HcodeCollaborationTeamCreateParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let team_id = params.team_id.clone();
        let team = TeamWorkspace {
            id: params.team_id,
            name: params.name,
            enterprise_runtime_enabled: params.enterprise_runtime_enabled,
            created_at: params.now,
            updated_at: params.now,
        };
        self.with_state(team_id, move |state| {
            state.create_team(team, params.actor_id)
        })
        .await
    }

    pub(crate) async fn add_member(
        &self,
        params: HcodeCollaborationMemberAddParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let team_id = params.team_id.clone();
        let actor_id = params.actor_id.clone();
        let member = TeamMember {
            id: format!("{}:{}", params.team_id, params.member_actor_id),
            team_id: params.team_id,
            actor_id: params.member_actor_id,
            role: collaboration_role(params.role),
            created_at: params.now,
        };
        self.with_state(team_id.clone(), move |state| {
            state.add_member(&team_id, &actor_id, member)
        })
        .await
    }

    pub(crate) async fn create_remote_task(
        &self,
        params: HcodeCollaborationRemoteTaskCreateParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let team_id = params.team_id.clone();
        let task = RemoteTask {
            id: params.task_id,
            team_id: params.team_id,
            thread_id: params.thread_id,
            requested_by: params.actor_id,
            runtime_description: params.runtime_description,
            status: RemoteTaskStatus::RuntimeRequired,
            created_at: params.now,
            updated_at: params.now,
        };
        self.with_state(team_id, move |state| state.request_remote_task(task))
            .await
    }

    pub(crate) async fn create_approval(
        &self,
        params: HcodeCollaborationApprovalCreateParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let team_id = params.team_id.clone();
        let approval = SharedApproval {
            id: params.approval_id,
            team_id: params.team_id,
            thread_id: params.thread_id,
            requested_by: params.actor_id,
            summary: params.summary,
            status: SharedApprovalStatus::Pending,
            resolved_by: None,
            created_at: params.now,
            updated_at: params.now,
        };
        self.with_state(team_id, move |state| state.request_approval(approval))
            .await
    }

    pub(crate) async fn resolve_approval(
        &self,
        params: HcodeCollaborationApprovalResolveParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let team_id = params.team_id.clone();
        let actor_id = params.actor_id;
        let approval_id = params.approval_id;
        self.with_state(team_id.clone(), move |state| {
            state.resolve_approval(
                &team_id,
                &actor_id,
                &approval_id,
                params.approved,
                params.now,
            )
        })
        .await
    }

    async fn with_state<F>(
        &self,
        team_id: String,
        action: F,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError>
    where
        F: FnOnce(&mut CollaborationState) -> Result<(), CollaborationError> + Send + 'static,
    {
        let store = self.store.clone();
        let response = tokio::task::spawn_blocking(move || {
            let mut state = store.load()?;
            let rejection = action(&mut state).err().map(api_rejection);
            if rejection.is_none() {
                store.save(&state)?;
            }
            Ok::<_, std::io::Error>(snapshot(&state, &team_id, rejection))
        })
        .await
        .map_err(|err| internal_error(format!("协作任务失败: {err}")))?
        .map_err(|err| internal_error(format!("协作状态失败: {err}")))?;
        Ok(Some(response.into()))
    }
}

fn collaboration_role(role: HcodeCollaborationRole) -> CollaborationRole {
    match role {
        HcodeCollaborationRole::Owner => CollaborationRole::Owner,
        HcodeCollaborationRole::Maintainer => CollaborationRole::Maintainer,
        HcodeCollaborationRole::Contributor => CollaborationRole::Contributor,
        HcodeCollaborationRole::Viewer => CollaborationRole::Viewer,
        HcodeCollaborationRole::Approver => CollaborationRole::Approver,
    }
}

fn api_role(role: CollaborationRole) -> HcodeCollaborationRole {
    match role {
        CollaborationRole::Owner => HcodeCollaborationRole::Owner,
        CollaborationRole::Maintainer => HcodeCollaborationRole::Maintainer,
        CollaborationRole::Contributor => HcodeCollaborationRole::Contributor,
        CollaborationRole::Viewer => HcodeCollaborationRole::Viewer,
        CollaborationRole::Approver => HcodeCollaborationRole::Approver,
    }
}

fn api_rejection(error: CollaborationError) -> HcodeCollaborationRejection {
    let (code, message) = match error {
        CollaborationError::TeamNotFound => (
            HcodeCollaborationRejectionCode::TeamNotFound,
            "team was not found".to_owned(),
        ),
        CollaborationError::MemberNotFound => (
            HcodeCollaborationRejectionCode::MemberNotFound,
            "actor is not a team member".to_owned(),
        ),
        CollaborationError::PermissionDenied => (
            HcodeCollaborationRejectionCode::PermissionDenied,
            "actor does not have permission for this operation".to_owned(),
        ),
        CollaborationError::EnterpriseRuntimeRequired => (
            HcodeCollaborationRejectionCode::EnterpriseRuntimeDisabled,
            "enterprise collaboration runtime is disabled for this team".to_owned(),
        ),
        CollaborationError::InvalidInput(message) => (
            HcodeCollaborationRejectionCode::InvalidInput,
            message.to_owned(),
        ),
    };
    HcodeCollaborationRejection {
        code,
        message,
        retryable: false,
    }
}

fn snapshot(
    state: &CollaborationState,
    team_id: &str,
    rejection: Option<HcodeCollaborationRejection>,
) -> HcodeCollaborationReadResponse {
    let workspace = state.teams.get(team_id);
    HcodeCollaborationReadResponse {
        available: workspace.is_some(),
        rejection,
        team: workspace.map(|team| HcodeCollaborationTeam {
            id: team.id.clone(),
            name: team.name.clone(),
            enterprise_runtime_enabled: team.enterprise_runtime_enabled,
            created_at: team.created_at,
            updated_at: team.updated_at,
        }),
        members: state
            .members
            .values()
            .filter(|member| member.team_id == team_id)
            .map(|member| HcodeCollaborationMember {
                id: member.id.clone(),
                actor_id: member.actor_id.clone(),
                role: api_role(member.role),
                created_at: member.created_at,
            })
            .collect(),
        remote_tasks: state
            .remote_tasks
            .values()
            .filter(|task| task.team_id == team_id)
            .map(|task| HcodeCollaborationRemoteTask {
                id: task.id.clone(),
                thread_id: task.thread_id.clone(),
                requested_by: task.requested_by.clone(),
                runtime_description: task.runtime_description.clone(),
                status: HcodeCollaborationRemoteTaskStatus::RuntimeRequired,
                created_at: task.created_at,
                updated_at: task.updated_at,
            })
            .collect(),
        approvals: state
            .approvals
            .values()
            .filter(|approval| approval.team_id == team_id)
            .map(|approval| HcodeCollaborationApproval {
                id: approval.id.clone(),
                thread_id: approval.thread_id.clone(),
                requested_by: approval.requested_by.clone(),
                summary: approval.summary.clone(),
                status: match approval.status {
                    SharedApprovalStatus::Pending => HcodeCollaborationApprovalStatus::Pending,
                    SharedApprovalStatus::Approved => HcodeCollaborationApprovalStatus::Approved,
                    SharedApprovalStatus::Rejected => HcodeCollaborationApprovalStatus::Rejected,
                },
                resolved_by: approval.resolved_by.clone(),
                created_at: approval.created_at,
                updated_at: approval.updated_at,
            })
            .collect(),
        audit: state
            .audit
            .iter()
            .filter(|event| event.team_id == team_id)
            .map(|event| HcodeCollaborationAuditEvent {
                id: event.id.clone(),
                actor_id: event.actor_id.clone(),
                action: event.action.clone(),
                target_id: event.target_id.clone(),
                occurred_at: event.occurred_at,
            })
            .collect(),
    }
}
