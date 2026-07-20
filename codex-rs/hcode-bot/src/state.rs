use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;

use serde::Deserialize;
use serde::Serialize;

use crate::BotConfig;
use crate::BotQueueMode;
use crate::BotSender;
use crate::GatewayConversationKey;
use crate::GatewayDispatchAction;
use crate::GatewayIncomingMessage;
use crate::GatewayOutboundMessage;
use crate::dispatch_action;

const STATE_VERSION: u32 = 1;
const MAX_DEDUPLICATION_RECORDS: usize = 20_000;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayQueuedMessage {
    pub message: GatewayIncomingMessage,
    pub queued_at: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewaySessionBinding {
    #[serde(default)]
    pub conversation: Option<GatewayConversationKey>,
    pub thread_id: String,
    pub active_turn_id: Option<String>,
    pub last_message_id: Option<String>,
    pub updated_at: i64,
    #[serde(default)]
    pub last_received_at: Option<i64>,
    #[serde(default)]
    pub queued_messages: Vec<GatewayQueuedMessage>,
}

/// A safe, side-effect-free ingress decision for a normalized platform message.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GatewayIngressDecision {
    Duplicate,
    Rejected {
        reason: &'static str,
    },
    AwaitingPairing,
    Debounced,
    Dispatch {
        action: GatewayDispatchAction,
        max_steps: Option<u32>,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum GatewayMessageState {
    Received,
    Dispatched,
    Completed,
    Rejected,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayMessageRecord {
    pub state: GatewayMessageState,
    pub received_at: i64,
    pub updated_at: i64,
    pub thread_id: Option<String>,
    pub turn_id: Option<String>,
    /// Kept until the message reaches a terminal state so a crash after deduplication can replay it.
    #[serde(default)]
    pub message: Option<GatewayIncomingMessage>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayPlatformCheckpoint {
    pub cursor: Option<String>,
    pub connected: bool,
    pub last_connected_at: Option<i64>,
    pub last_disconnected_at: Option<i64>,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayPendingApproval {
    pub approval_id: String,
    pub app_server_request_id: serde_json::Value,
    pub thread_id: String,
    pub turn_id: String,
    pub item_id: String,
    pub conversation_key: String,
    pub kind: String,
    pub summary: String,
    pub created_at: i64,
    pub resolved_at: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayPersistentState {
    pub version: u32,
    pub updated_at: i64,
    #[serde(default)]
    pub sessions: BTreeMap<String, GatewaySessionBinding>,
    #[serde(default)]
    pub messages: BTreeMap<String, GatewayMessageRecord>,
    #[serde(default)]
    pub outbound: Vec<GatewayOutboundMessage>,
    #[serde(default)]
    pub approvals: BTreeMap<String, GatewayPendingApproval>,
    #[serde(default)]
    pub checkpoints: BTreeMap<String, GatewayPlatformCheckpoint>,
    #[serde(default)]
    pub paired_conversations: BTreeMap<String, i64>,
}

impl Default for GatewayPersistentState {
    fn default() -> Self {
        Self {
            version: STATE_VERSION,
            updated_at: 0,
            sessions: BTreeMap::new(),
            messages: BTreeMap::new(),
            outbound: Vec::new(),
            approvals: BTreeMap::new(),
            checkpoints: BTreeMap::new(),
            paired_conversations: BTreeMap::new(),
        }
    }
}

impl GatewayPersistentState {
    /// Accepts only authorized, paired, non-duplicate input and records queue/debounce state.
    /// It never contacts a provider or starts a Codex turn itself.
    pub fn accept_incoming(
        &mut self,
        config: &BotConfig,
        message: &GatewayIncomingMessage,
        now: i64,
    ) -> GatewayIngressDecision {
        if !config.enabled {
            return GatewayIngressDecision::Rejected {
                reason: "botDisabled",
            };
        }
        let sender = match &message.group_id {
            Some(group_id) => BotSender::group(&message.sender_id, group_id),
            None => BotSender::direct(&message.sender_id),
        };
        if !config.access_control.allows(&sender) {
            return GatewayIngressDecision::Rejected {
                reason: "notAllowed",
            };
        }
        let conversation_key = message.conversation.storage_key();
        if config.pairing_required && !self.paired_conversations.contains_key(&conversation_key) {
            return GatewayIngressDecision::AwaitingPairing;
        }
        if !self.record_received(message, now) {
            return GatewayIngressDecision::Duplicate;
        }
        let session = self.sessions.get_mut(&conversation_key);
        if let Some(debounce_ms) = config.debounce_ms
            && session
                .as_ref()
                .and_then(|session| session.last_received_at)
                .is_some_and(|last| {
                    message.received_at.saturating_sub(last) * 1_000 < i64::from(debounce_ms)
                })
        {
            self.mark_rejected(message, now);
            return GatewayIngressDecision::Debounced;
        }
        let action = match session {
            Some(session) => {
                session.last_received_at = Some(message.received_at);
                session.updated_at = now;
                let action = dispatch_action(
                    config.queue_mode.unwrap_or(BotQueueMode::Sequential),
                    true,
                    session.active_turn_id.is_some(),
                );
                if action == GatewayDispatchAction::Queue {
                    session.queued_messages.push(GatewayQueuedMessage {
                        message: message.clone(),
                        queued_at: now,
                    });
                }
                action
            }
            None => GatewayDispatchAction::StartThreadAndTurn,
        };
        GatewayIngressDecision::Dispatch {
            action,
            max_steps: config.max_steps,
        }
    }

    /// Marks an explicitly verified conversation as paired. Pairing state contains no secret.
    pub fn pair_conversation(&mut self, conversation: &GatewayConversationKey, now: i64) {
        self.paired_conversations
            .insert(conversation.storage_key(), now);
        self.updated_at = now;
    }

    /// Adds or updates the durable external-conversation to Codex-thread mapping.
    pub fn bind_session(
        &mut self,
        conversation: GatewayConversationKey,
        thread_id: String,
        active_turn_id: Option<String>,
        now: i64,
    ) {
        self.sessions.insert(
            conversation.storage_key(),
            GatewaySessionBinding {
                conversation: Some(conversation),
                thread_id,
                active_turn_id,
                last_message_id: None,
                updated_at: now,
                last_received_at: None,
                queued_messages: Vec::new(),
            },
        );
        self.updated_at = now;
    }
    pub fn has_seen(&self, deduplication_key: &str) -> bool {
        self.messages.contains_key(deduplication_key)
    }

    pub fn record_received(&mut self, message: &GatewayIncomingMessage, now: i64) -> bool {
        let key = message.deduplication_key();
        if self.messages.contains_key(&key) {
            return false;
        }
        self.messages.insert(
            key,
            GatewayMessageRecord {
                state: GatewayMessageState::Received,
                received_at: message.received_at,
                updated_at: now,
                thread_id: None,
                turn_id: None,
                message: Some(message.clone()),
            },
        );
        self.updated_at = now;
        self.prune_deduplication_records();
        true
    }

    pub fn mark_completed(&mut self, deduplication_key: &str, now: i64) {
        if let Some(record) = self.messages.get_mut(deduplication_key) {
            record.state = GatewayMessageState::Completed;
            record.message = None;
            record.updated_at = now;
        }
        self.updated_at = now;
    }

    pub fn mark_rejected(&mut self, message: &GatewayIncomingMessage, now: i64) {
        if let Some(record) = self.messages.get_mut(&message.deduplication_key()) {
            record.state = GatewayMessageState::Rejected;
            record.message = None;
            record.updated_at = now;
        }
        self.updated_at = now;
    }

    pub fn recoverable_messages(&self) -> Vec<GatewayIncomingMessage> {
        self.messages
            .values()
            .filter(|record| record.state == GatewayMessageState::Received)
            .filter_map(|record| record.message.clone())
            .collect()
    }

    pub fn mark_dispatched(
        &mut self,
        message: &GatewayIncomingMessage,
        thread_id: String,
        turn_id: Option<String>,
        now: i64,
    ) {
        if let Some(record) = self.messages.get_mut(&message.deduplication_key()) {
            record.state = GatewayMessageState::Dispatched;
            record.thread_id = Some(thread_id);
            record.turn_id = turn_id;
            record.updated_at = now;
        }
        self.updated_at = now;
    }

    fn prune_deduplication_records(&mut self) {
        while self.messages.len() > MAX_DEDUPLICATION_RECORDS {
            let Some(oldest) = self
                .messages
                .iter()
                .min_by_key(|(_, record)| record.updated_at)
                .map(|(key, _)| key.clone())
            else {
                break;
            };
            self.messages.remove(&oldest);
        }
    }
}

#[derive(Debug, Clone)]
pub struct GatewayStateStore {
    path: PathBuf,
}

impl GatewayStateStore {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    pub fn load(&self) -> io::Result<GatewayPersistentState> {
        match fs::read(&self.path) {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error)),
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                Ok(GatewayPersistentState::default())
            }
            Err(error) => Err(error),
        }
    }

    pub fn save(&self, state: &GatewayPersistentState) -> io::Result<()> {
        let parent = self.path.parent().ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                "gateway state path has no parent",
            )
        })?;
        fs::create_dir_all(parent)?;
        let temporary = self.path.with_extension("json.tmp");
        let bytes = serde_json::to_vec_pretty(state).map_err(io::Error::other)?;
        fs::write(&temporary, bytes)?;
        if self.path.exists() {
            fs::remove_file(&self.path)?;
        }
        fs::rename(temporary, &self.path)
    }
}
