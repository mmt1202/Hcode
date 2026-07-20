use std::sync::Arc;
use std::sync::atomic::AtomicI64;
use std::sync::atomic::Ordering;
use std::time::Duration;

use codex_app_server_client::AppServerClient;
use codex_app_server_client::AppServerEvent;
use codex_app_server_client::RemoteAppServerClient;
use codex_app_server_client::RemoteAppServerConnectArgs;
use codex_app_server_client::RemoteAppServerEndpoint;
use codex_app_server_protocol::ApprovalsReviewer;
use codex_app_server_protocol::AskForApproval;
use codex_app_server_protocol::ClientRequest;
use codex_app_server_protocol::CommandExecutionApprovalDecision;
use codex_app_server_protocol::CommandExecutionRequestApprovalResponse;
use codex_app_server_protocol::FileChangeApprovalDecision;
use codex_app_server_protocol::FileChangeRequestApprovalResponse;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_app_server_protocol::RequestId;
use codex_app_server_protocol::ServerNotification;
use codex_app_server_protocol::ServerRequest;
use codex_app_server_protocol::ThreadReadParams;
use codex_app_server_protocol::ThreadReadResponse;
use codex_app_server_protocol::ThreadSource;
use codex_app_server_protocol::ThreadStartParams;
use codex_app_server_protocol::ThreadStartResponse;
use codex_app_server_protocol::TurnStartParams;
use codex_app_server_protocol::TurnStartResponse;
use codex_app_server_protocol::TurnStatus;
use codex_app_server_protocol::TurnSteerParams;
use codex_app_server_protocol::TurnSteerResponse;
use codex_app_server_protocol::UserInput;
use codex_hcode_bot::BotApprovalMode;
use tokio::sync::mpsc;
use tokio::sync::oneshot;
use tracing::warn;

const APP_SERVER_CHANNEL_CAPACITY: usize = 256;
const RECONNECT_MAX_DELAY: Duration = Duration::from_secs(30);

#[derive(Debug, Clone)]
pub(crate) struct AppServerConnectionConfig {
    pub websocket_url: String,
    pub auth_token: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ApprovalKind {
    CommandExecution,
    FileChange,
}

impl ApprovalKind {
    pub(crate) fn as_str(self) -> &'static str {
        match self {
            Self::CommandExecution => "commandExecution",
            Self::FileChange => "fileChange",
        }
    }
}

#[derive(Debug, Clone)]
pub(crate) struct AppServerApprovalRequest {
    pub request_id: RequestId,
    pub thread_id: String,
    pub turn_id: String,
    pub item_id: String,
    pub kind: ApprovalKind,
    pub summary: String,
}

#[derive(Debug, Clone)]
pub(crate) enum GatewayAppServerEvent {
    Connected { server_version: Option<String> },
    Disconnected { message: String },
    Notification(ServerNotification),
    ApprovalRequested(AppServerApprovalRequest),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct DispatchResult {
    pub thread_id: String,
    pub turn_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ThreadRuntimeState {
    pub thread_id: String,
    pub active_turn_id: Option<String>,
}

enum AppServerCommand {
    StartThreadAndTurn {
        workspace: String,
        model: Option<String>,
        approval_mode: BotApprovalMode,
        prompt: String,
        client_message_id: String,
        response: oneshot::Sender<Result<DispatchResult, String>>,
    },
    StartTurn {
        thread_id: String,
        prompt: String,
        client_message_id: String,
        response: oneshot::Sender<Result<DispatchResult, String>>,
    },
    SteerTurn {
        thread_id: String,
        turn_id: String,
        prompt: String,
        client_message_id: String,
        response: oneshot::Sender<Result<DispatchResult, String>>,
    },
    ReadThread {
        thread_id: String,
        response: oneshot::Sender<Result<ThreadRuntimeState, String>>,
    },
    ResolveApproval {
        request_id: RequestId,
        kind: ApprovalKind,
        approved: bool,
        response: oneshot::Sender<Result<(), String>>,
    },
}

#[derive(Clone)]
pub(crate) struct AppServerHandle {
    command_tx: mpsc::Sender<AppServerCommand>,
}

pub(crate) struct AppServerBridge {
    pub handle: AppServerHandle,
    pub events: mpsc::UnboundedReceiver<GatewayAppServerEvent>,
}

impl AppServerBridge {
    pub(crate) fn spawn(config: AppServerConnectionConfig) -> Self {
        let (command_tx, command_rx) = mpsc::channel(APP_SERVER_CHANNEL_CAPACITY);
        let (event_tx, events) = mpsc::unbounded_channel();
        tokio::spawn(connection_loop(config, command_rx, event_tx));
        Self {
            handle: AppServerHandle { command_tx },
            events,
        }
    }
}

impl AppServerHandle {
    pub(crate) async fn start_thread_and_turn(
        &self,
        workspace: String,
        model: Option<String>,
        approval_mode: BotApprovalMode,
        prompt: String,
        client_message_id: String,
    ) -> Result<DispatchResult, String> {
        let (response, receiver) = oneshot::channel();
        self.command_tx
            .send(AppServerCommand::StartThreadAndTurn {
                workspace,
                model,
                approval_mode,
                prompt,
                client_message_id,
                response,
            })
            .await
            .map_err(|_| "app-server bridge stopped".to_owned())?;
        receiver
            .await
            .map_err(|_| "app-server bridge dropped the dispatch response".to_owned())?
    }

    pub(crate) async fn start_turn(
        &self,
        thread_id: String,
        prompt: String,
        client_message_id: String,
    ) -> Result<DispatchResult, String> {
        let (response, receiver) = oneshot::channel();
        self.command_tx
            .send(AppServerCommand::StartTurn {
                thread_id,
                prompt,
                client_message_id,
                response,
            })
            .await
            .map_err(|_| "app-server bridge stopped".to_owned())?;
        receiver
            .await
            .map_err(|_| "app-server bridge dropped the turn response".to_owned())?
    }

    pub(crate) async fn steer_turn(
        &self,
        thread_id: String,
        turn_id: String,
        prompt: String,
        client_message_id: String,
    ) -> Result<DispatchResult, String> {
        let (response, receiver) = oneshot::channel();
        self.command_tx
            .send(AppServerCommand::SteerTurn {
                thread_id,
                turn_id,
                prompt,
                client_message_id,
                response,
            })
            .await
            .map_err(|_| "app-server bridge stopped".to_owned())?;
        receiver
            .await
            .map_err(|_| "app-server bridge dropped the steer response".to_owned())?
    }

    pub(crate) async fn read_thread(
        &self,
        thread_id: String,
    ) -> Result<ThreadRuntimeState, String> {
        let (response, receiver) = oneshot::channel();
        self.command_tx
            .send(AppServerCommand::ReadThread {
                thread_id,
                response,
            })
            .await
            .map_err(|_| "app-server bridge stopped".to_owned())?;
        receiver
            .await
            .map_err(|_| "app-server bridge dropped the thread response".to_owned())?
    }

    pub(crate) async fn resolve_approval(
        &self,
        request_id: RequestId,
        kind: ApprovalKind,
        approved: bool,
    ) -> Result<(), String> {
        let (response, receiver) = oneshot::channel();
        self.command_tx
            .send(AppServerCommand::ResolveApproval {
                request_id,
                kind,
                approved,
                response,
            })
            .await
            .map_err(|_| "app-server bridge stopped".to_owned())?;
        receiver
            .await
            .map_err(|_| "app-server bridge dropped the approval response".to_owned())?
    }
}

async fn connection_loop(
    config: AppServerConnectionConfig,
    mut commands: mpsc::Receiver<AppServerCommand>,
    events: mpsc::UnboundedSender<GatewayAppServerEvent>,
) {
    let request_ids = Arc::new(AtomicI64::new(1));
    let mut reconnect_delay = Duration::from_secs(1);
    loop {
        let mut client = match connect(&config).await {
            Ok(client) => client,
            Err(error) => {
                let message = format!("failed to connect to app-server: {error}");
                let _ = events.send(GatewayAppServerEvent::Disconnected { message });
                tokio::time::sleep(reconnect_delay).await;
                reconnect_delay = (reconnect_delay * 2).min(RECONNECT_MAX_DELAY);
                continue;
            }
        };
        reconnect_delay = Duration::from_secs(1);
        let server_version = match &client {
            AppServerClient::Remote(remote) => remote.server_version().map(str::to_owned),
            AppServerClient::InProcess(_) => None,
        };
        let _ = events.send(GatewayAppServerEvent::Connected { server_version });

        loop {
            tokio::select! {
                command = commands.recv() => {
                    let Some(command) = command else {
                        let _ = client.shutdown().await;
                        return;
                    };
                    process_command(&client, command, &request_ids).await;
                }
                event = client.next_event() => {
                    let Some(event) = event else {
                        let _ = events.send(GatewayAppServerEvent::Disconnected {
                            message: "app-server event stream closed".to_owned(),
                        });
                        break;
                    };
                    if !forward_event(&client, event, &events).await {
                        break;
                    }
                }
            }
        }
    }
}

async fn connect(config: &AppServerConnectionConfig) -> std::io::Result<AppServerClient> {
    let remote = RemoteAppServerClient::connect(RemoteAppServerConnectArgs {
        endpoint: RemoteAppServerEndpoint::WebSocket {
            websocket_url: config.websocket_url.clone(),
            auth_token: config.auth_token.clone(),
        },
        client_name: "hcode-bot-gateway".to_owned(),
        client_version: env!("CARGO_PKG_VERSION").to_owned(),
        experimental_api: false,
        mcp_server_openai_form_elicitation: false,
        opt_out_notification_methods: Vec::new(),
        channel_capacity: APP_SERVER_CHANNEL_CAPACITY,
    })
    .await?;
    Ok(AppServerClient::Remote(remote))
}

async fn process_command(
    client: &AppServerClient,
    command: AppServerCommand,
    request_ids: &AtomicI64,
) {
    match command {
        AppServerCommand::StartThreadAndTurn {
            workspace,
            model,
            approval_mode,
            prompt,
            client_message_id,
            response,
        } => {
            let result = start_thread_and_turn(
                client,
                request_ids,
                workspace,
                model,
                approval_mode,
                prompt,
                client_message_id,
            )
            .await;
            let _ = response.send(result);
        }
        AppServerCommand::StartTurn {
            thread_id,
            prompt,
            client_message_id,
            response,
        } => {
            let result =
                start_turn(client, request_ids, thread_id, prompt, client_message_id).await;
            let _ = response.send(result);
        }
        AppServerCommand::SteerTurn {
            thread_id,
            turn_id,
            prompt,
            client_message_id,
            response,
        } => {
            let result = steer_turn(
                client,
                request_ids,
                thread_id,
                turn_id,
                prompt,
                client_message_id,
            )
            .await;
            let _ = response.send(result);
        }
        AppServerCommand::ReadThread {
            thread_id,
            response,
        } => {
            let result = read_thread(client, request_ids, thread_id).await;
            let _ = response.send(result);
        }
        AppServerCommand::ResolveApproval {
            request_id,
            kind,
            approved,
            response,
        } => {
            let result = resolve_approval(client, request_id, kind, approved).await;
            let _ = response.send(result);
        }
    }
}

async fn start_thread_and_turn(
    client: &AppServerClient,
    request_ids: &AtomicI64,
    workspace: String,
    model: Option<String>,
    approval_mode: BotApprovalMode,
    prompt: String,
    client_message_id: String,
) -> Result<DispatchResult, String> {
    let params = ThreadStartParams {
        model,
        cwd: Some(workspace),
        approval_policy: Some(map_approval_mode(approval_mode)),
        approvals_reviewer: Some(ApprovalsReviewer::User),
        thread_source: Some(ThreadSource::Feature("hcode-bot".to_owned())),
        ..Default::default()
    };
    let response: ThreadStartResponse = client
        .request_typed(ClientRequest::ThreadStart {
            request_id: next_request_id(request_ids),
            params,
        })
        .await
        .map_err(|error| format!("thread/start failed: {error}"))?;
    start_turn(
        client,
        request_ids,
        response.thread.id,
        prompt,
        client_message_id,
    )
    .await
}

async fn start_turn(
    client: &AppServerClient,
    request_ids: &AtomicI64,
    thread_id: String,
    prompt: String,
    client_message_id: String,
) -> Result<DispatchResult, String> {
    let params = TurnStartParams {
        thread_id: thread_id.clone(),
        client_user_message_id: Some(client_message_id),
        input: text_input(prompt),
        ..Default::default()
    };
    let response: TurnStartResponse = client
        .request_typed(ClientRequest::TurnStart {
            request_id: next_request_id(request_ids),
            params,
        })
        .await
        .map_err(|error| format!("turn/start failed: {error}"))?;
    Ok(DispatchResult {
        thread_id,
        turn_id: response.turn.id,
    })
}

async fn steer_turn(
    client: &AppServerClient,
    request_ids: &AtomicI64,
    thread_id: String,
    turn_id: String,
    prompt: String,
    client_message_id: String,
) -> Result<DispatchResult, String> {
    let params = TurnSteerParams {
        thread_id: thread_id.clone(),
        client_user_message_id: Some(client_message_id),
        input: text_input(prompt),
        expected_turn_id: turn_id,
        ..Default::default()
    };
    let response: TurnSteerResponse = client
        .request_typed(ClientRequest::TurnSteer {
            request_id: next_request_id(request_ids),
            params,
        })
        .await
        .map_err(|error| format!("turn/steer failed: {error}"))?;
    Ok(DispatchResult {
        thread_id,
        turn_id: response.turn_id,
    })
}

async fn read_thread(
    client: &AppServerClient,
    request_ids: &AtomicI64,
    thread_id: String,
) -> Result<ThreadRuntimeState, String> {
    let response: ThreadReadResponse = client
        .request_typed(ClientRequest::ThreadRead {
            request_id: next_request_id(request_ids),
            params: ThreadReadParams {
                thread_id: thread_id.clone(),
                include_turns: true,
            },
        })
        .await
        .map_err(|error| format!("thread/read failed for `{thread_id}`: {error}"))?;
    let active_turn_id = response
        .thread
        .turns
        .iter()
        .rev()
        .find(|turn| turn.status == TurnStatus::InProgress)
        .map(|turn| turn.id.clone());
    Ok(ThreadRuntimeState {
        thread_id,
        active_turn_id,
    })
}

async fn resolve_approval(
    client: &AppServerClient,
    request_id: RequestId,
    kind: ApprovalKind,
    approved: bool,
) -> Result<(), String> {
    let result = match kind {
        ApprovalKind::CommandExecution => {
            serde_json::to_value(CommandExecutionRequestApprovalResponse {
                decision: if approved {
                    CommandExecutionApprovalDecision::Accept
                } else {
                    CommandExecutionApprovalDecision::Decline
                },
            })
        }
        ApprovalKind::FileChange => serde_json::to_value(FileChangeRequestApprovalResponse {
            decision: if approved {
                FileChangeApprovalDecision::Accept
            } else {
                FileChangeApprovalDecision::Decline
            },
        }),
    }
    .map_err(|error| format!("failed to encode approval response: {error}"))?;
    client
        .resolve_server_request(request_id, result)
        .await
        .map_err(|error| format!("failed to resolve app-server approval: {error}"))
}

async fn forward_event(
    client: &AppServerClient,
    event: AppServerEvent,
    events: &mpsc::UnboundedSender<GatewayAppServerEvent>,
) -> bool {
    match event {
        AppServerEvent::ServerNotification(notification) => {
            let _ = events.send(GatewayAppServerEvent::Notification(notification));
            true
        }
        AppServerEvent::ServerRequest(request) => {
            if let Some(approval) = approval_from_request(&request) {
                let _ = events.send(GatewayAppServerEvent::ApprovalRequested(approval));
            } else if let Err(error) = client
                .reject_server_request(
                    request.id().clone(),
                    JSONRPCErrorError {
                        code: -32000,
                        message: "hcode-bot-gateway cannot safely answer this interactive request"
                            .to_owned(),
                        data: None,
                    },
                )
                .await
            {
                warn!(%error, "failed to reject unsupported app-server request");
            }
            true
        }
        AppServerEvent::Lagged { skipped } => {
            warn!(skipped, "app-server event stream lagged");
            true
        }
        AppServerEvent::Disconnected { message } => {
            let _ = events.send(GatewayAppServerEvent::Disconnected { message });
            false
        }
    }
}

fn approval_from_request(request: &ServerRequest) -> Option<AppServerApprovalRequest> {
    match request {
        ServerRequest::CommandExecutionRequestApproval { request_id, params } => {
            Some(AppServerApprovalRequest {
                request_id: request_id.clone(),
                thread_id: params.thread_id.clone(),
                turn_id: params.turn_id.clone(),
                item_id: params.item_id.clone(),
                kind: ApprovalKind::CommandExecution,
                summary: params
                    .command
                    .clone()
                    .or_else(|| params.reason.clone())
                    .unwrap_or_else(|| "Codex 请求执行命令".to_owned()),
            })
        }
        ServerRequest::FileChangeRequestApproval { request_id, params } => {
            Some(AppServerApprovalRequest {
                request_id: request_id.clone(),
                thread_id: params.thread_id.clone(),
                turn_id: params.turn_id.clone(),
                item_id: params.item_id.clone(),
                kind: ApprovalKind::FileChange,
                summary: params
                    .reason
                    .clone()
                    .unwrap_or_else(|| "Codex 请求写入文件".to_owned()),
            })
        }
        _ => None,
    }
}

fn next_request_id(request_ids: &AtomicI64) -> RequestId {
    RequestId::Integer(request_ids.fetch_add(1, Ordering::Relaxed))
}

fn text_input(text: String) -> Vec<UserInput> {
    vec![UserInput::Text {
        text,
        text_elements: Vec::new(),
    }]
}

fn map_approval_mode(mode: BotApprovalMode) -> AskForApproval {
    match mode {
        BotApprovalMode::Untrusted | BotApprovalMode::OnFailure => AskForApproval::UnlessTrusted,
        BotApprovalMode::OnRequest => AskForApproval::OnRequest,
        BotApprovalMode::Never => AskForApproval::Never,
    }
}
