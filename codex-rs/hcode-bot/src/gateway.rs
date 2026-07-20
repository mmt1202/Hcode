use serde::Deserialize;
use serde::Serialize;

use crate::BotPlatform;
use crate::BotQueueMode;

/// Stable platform-scoped conversation key used by the persistent gateway state.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayConversationKey {
    pub platform: BotPlatform,
    pub account_id: String,
    pub conversation_id: String,
    #[serde(default)]
    pub is_group: bool,
}

impl GatewayConversationKey {
    pub fn storage_key(&self) -> String {
        format!(
            "{}:{}:{}:{}",
            platform_id(self.platform),
            self.account_id,
            if self.is_group { "group" } else { "direct" },
            self.conversation_id
        )
    }
}

/// Normalized incoming message produced by a concrete QQ, WeChat or Lark adapter.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayIncomingMessage {
    pub message_id: String,
    pub conversation: GatewayConversationKey,
    pub sender_id: String,
    pub sender_display_name: Option<String>,
    pub group_id: Option<String>,
    pub text: String,
    pub received_at: i64,
    #[serde(default)]
    pub attachments: Vec<GatewayAttachment>,
    pub reply_to_message_id: Option<String>,
}

impl GatewayIncomingMessage {
    pub fn deduplication_key(&self) -> String {
        format!("{}:{}", self.conversation.storage_key(), self.message_id)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayAttachment {
    pub attachment_id: String,
    pub name: String,
    pub media_type: Option<String>,
    pub download_url: Option<String>,
    pub size_bytes: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayOutboundMessage {
    pub delivery_id: String,
    pub conversation: GatewayConversationKey,
    pub kind: GatewayOutboundKind,
    pub text: String,
    pub reply_to_message_id: Option<String>,
    #[serde(default)]
    pub artifacts: Vec<GatewayArtifact>,
    pub created_at: i64,
    pub attempt_count: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum GatewayOutboundKind {
    Progress,
    Result,
    Error,
    ApprovalRequest,
    ApprovalResolved,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GatewayArtifact {
    pub name: String,
    pub media_type: Option<String>,
    pub local_path: Option<String>,
    pub download_url: Option<String>,
    pub size_bytes: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum GatewayDispatchAction {
    StartThreadAndTurn,
    StartTurn,
    SteerActiveTurn,
    Queue,
    Drop,
}

pub fn dispatch_action(
    queue_mode: BotQueueMode,
    has_thread: bool,
    active_turn: bool,
) -> GatewayDispatchAction {
    if !has_thread {
        return GatewayDispatchAction::StartThreadAndTurn;
    }
    if !active_turn {
        return GatewayDispatchAction::StartTurn;
    }
    match queue_mode {
        BotQueueMode::Sequential => GatewayDispatchAction::Queue,
        BotQueueMode::DropWhenBusy => GatewayDispatchAction::Drop,
        BotQueueMode::Interrupt => GatewayDispatchAction::SteerActiveTurn,
    }
}

pub fn platform_id(platform: BotPlatform) -> &'static str {
    match platform {
        BotPlatform::Qq => "qq",
        BotPlatform::WeChat => "weChat",
        BotPlatform::Feishu => "feishu",
    }
}

pub fn parse_platform_id(value: &str) -> Option<BotPlatform> {
    match value {
        "qq" => Some(BotPlatform::Qq),
        "wechat" | "weChat" => Some(BotPlatform::WeChat),
        "feishu" | "lark" => Some(BotPlatform::Feishu),
        _ => None,
    }
}

pub fn platform_message_limit(platform: BotPlatform) -> usize {
    match platform {
        BotPlatform::Qq => 4_000,
        BotPlatform::WeChat => 2_048,
        BotPlatform::Feishu => 20_000,
    }
}

/// Splits on character boundaries so platform adapters never truncate UTF-8.
pub fn split_for_platform(platform: BotPlatform, text: &str) -> Vec<String> {
    let limit = platform_message_limit(platform);
    if text.chars().count() <= limit {
        return vec![text.to_owned()];
    }
    let mut parts = Vec::new();
    let mut current = String::new();
    for character in text.chars() {
        current.push(character);
        if current.chars().count() == limit {
            parts.push(std::mem::take(&mut current));
        }
    }
    if !current.is_empty() {
        parts.push(current);
    }
    parts
}
