use std::collections::HashMap;
use std::io;
use std::sync::Arc;
use std::sync::Mutex;

use crate::app_server::AppServerBridge;
use crate::app_server::AppServerConnectionConfig;
use crate::app_server::AppServerHandle;
use crate::config::GatewayLaunchConfig;
use crate::config::RuntimeCredential;
use crate::config::require_absolute_workspace;
use crate::http_server::router;
use crate::platform::PlatformConnector;
use axum::http::HeaderMap;
use codex_hcode_bot::BotConfig;
use codex_hcode_bot::BotPlatform;
use codex_hcode_bot::GatewayDispatchAction;
use codex_hcode_bot::GatewayIngressDecision;
use codex_hcode_bot::GatewayPersistentState;
use codex_hcode_bot::GatewayStateStore;
use codex_hcode_bot::validate_bot_config;
use serde_json::Value;
use tokio::net::TcpListener;

pub(crate) struct GatewayRuntime {
    config: BotConfig,
    connectors: HashMap<BotPlatform, PlatformConnector>,
    state_store: GatewayStateStore,
    state: Mutex<GatewayPersistentState>,
    app_server: AppServerHandle,
}

impl GatewayRuntime {
    fn new(launch: &GatewayLaunchConfig) -> io::Result<Self> {
        let config = launch.load_bot_config()?;
        let validation = validate_bot_config(&config);
        if !validation.is_valid() {
            return Err(io::Error::invalid_input("bot configuration is invalid"));
        }
        let secrets = launch.load_secret_store()?;
        let mut connectors = HashMap::new();
        for connection in config
            .connections
            .iter()
            .filter(|connection| connection.enabled)
        {
            let credential = RuntimeCredential::from_connection(
                connection.env_key.as_deref(),
                connection.secret_ref.as_deref(),
                &secrets,
            )?;
            connectors.insert(
                connection.platform,
                PlatformConnector::new(
                    connection,
                    config.control_service_url.as_deref(),
                    credential,
                )?,
            );
        }
        let app_server = AppServerBridge::spawn(AppServerConnectionConfig {
            websocket_url: launch.app_server_websocket_url.clone(),
            auth_token: launch.app_server_auth_token()?,
        });
        let state_store = GatewayStateStore::new(launch.state_path());
        let state = state_store.load()?;
        Ok(Self {
            config,
            connectors,
            state_store,
            state: Mutex::new(state),
            app_server: app_server.handle,
        })
    }

    pub(crate) fn availability(&self) -> Value {
        let providers = [BotPlatform::Qq, BotPlatform::WeChat, BotPlatform::Feishu]
            .into_iter()
            .map(|platform| {
                let configured = self.config.connections.iter().any(|connection| connection.platform == platform && connection.enabled);
                let availability = if !configured { "notConfigured" } else if self.connectors.contains_key(&platform) { "awaitingProviderWebhook" } else { "providerUnavailable" };
                serde_json::json!({"platform": format!("{:?}", platform), "availability": availability})
            })
            .collect::<Vec<_>>();
        serde_json::json!({"providers": providers, "appServer": "availabilityUnknown"})
    }

    pub(crate) fn verify_pairing(
        &self,
        platform: BotPlatform,
        headers: &HeaderMap,
    ) -> io::Result<()> {
        self.connectors
            .get(&platform)
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "providerUnavailable"))?
            .verify_control_authorization(headers)
    }

    pub(crate) fn pair(
        &self,
        platform: BotPlatform,
        account_id: String,
        conversation_id: String,
        is_group: bool,
    ) -> io::Result<()> {
        let conversation = codex_hcode_bot::GatewayConversationKey {
            platform,
            account_id,
            conversation_id,
            is_group,
        };
        let mut state = self
            .state
            .lock()
            .map_err(|_| io::Error::other("gateway state lock poisoned"))?;
        state.pair_conversation(&conversation, now());
        self.state_store.save(&state)
    }

    pub(crate) async fn webhook(
        &self,
        platform: BotPlatform,
        headers: HeaderMap,
        body: Vec<u8>,
    ) -> Result<Value, io::Error> {
        let connector = self
            .connectors
            .get(&platform)
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "providerUnavailable"))?;
        let decoded = connector.decode_webhook(&headers, &body)?;
        for message in decoded.messages {
            self.dispatch(message).await?;
        }
        Ok(decoded.response)
    }

    async fn dispatch(&self, message: codex_hcode_bot::GatewayIncomingMessage) -> io::Result<()> {
        let now = now();
        let decision = {
            let mut state = self
                .state
                .lock()
                .map_err(|_| io::Error::other("gateway state lock poisoned"))?;
            let decision = state.accept_incoming(&self.config, &message, now);
            self.state_store.save(&state)?;
            decision
        };
        let GatewayIngressDecision::Dispatch { action, .. } = decision else {
            return Ok(());
        };
        let workspace = self.config.default_workspace.as_deref().ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                "notConfigured: default_workspace",
            )
        })?;
        require_absolute_workspace(workspace)?;
        let result = match action {
            GatewayDispatchAction::StartThreadAndTurn => {
                self.app_server
                    .start_thread_and_turn(
                        workspace.to_owned(),
                        self.config.default_model.clone(),
                        self.config
                            .default_approval_mode
                            .unwrap_or(codex_hcode_bot::BotApprovalMode::OnRequest),
                        message.text.clone(),
                        message.message_id.clone(),
                    )
                    .await
            }
            GatewayDispatchAction::StartTurn => {
                let state = self
                    .state
                    .lock()
                    .map_err(|_| io::Error::other("gateway state lock poisoned"))?;
                let thread = state
                    .sessions
                    .get(&message.conversation.storage_key())
                    .ok_or_else(|| io::Error::other("missing session"))?
                    .thread_id
                    .clone();
                drop(state);
                self.app_server
                    .start_turn(thread, message.text.clone(), message.message_id.clone())
                    .await
            }
            GatewayDispatchAction::SteerActiveTurn => {
                let state = self
                    .state
                    .lock()
                    .map_err(|_| io::Error::other("gateway state lock poisoned"))?;
                let session = state
                    .sessions
                    .get(&message.conversation.storage_key())
                    .ok_or_else(|| io::Error::other("missing session"))?;
                let thread = session.thread_id.clone();
                let turn = session
                    .active_turn_id
                    .clone()
                    .ok_or_else(|| io::Error::other("missing active turn"))?;
                drop(state);
                self.app_server
                    .steer_turn(
                        thread,
                        turn,
                        message.text.clone(),
                        message.message_id.clone(),
                    )
                    .await
            }
            GatewayDispatchAction::Queue | GatewayDispatchAction::Drop => return Ok(()),
        }
        .map_err(io::Error::other)?;
        let mut state = self
            .state
            .lock()
            .map_err(|_| io::Error::other("gateway state lock poisoned"))?;
        state.bind_session(
            message.conversation.clone(),
            result.thread_id.clone(),
            Some(result.turn_id.clone()),
            now,
        );
        state.mark_dispatched(&message, result.thread_id, Some(result.turn_id), now);
        self.state_store.save(&state)
    }
}

pub async fn run_gateway(launch: GatewayLaunchConfig) -> anyhow::Result<()> {
    let runtime = Arc::new(GatewayRuntime::new(&launch)?);
    let listener = TcpListener::bind(launch.listen).await?;
    axum::serve(listener, router(runtime)).await?;
    Ok(())
}

fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or_default()
}
