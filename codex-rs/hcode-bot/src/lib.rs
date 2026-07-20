//! HCode Bot configuration model & validation.
//!
//! Persists bot gateway settings (QQ / WeChat / Feishu) to `bots.toml`.
//! Follows the same security invariant as `hcode-provider`: never store
//! plaintext secrets, only `secret_ref` / `env_key` references.

use serde::Deserialize;
use serde::Serialize;
use std::collections::HashMap;
use std::collections::HashSet;

mod automation;
mod gateway;
mod state;

pub use automation::*;
pub use gateway::*;
pub use state::*;

/// Approval mode mirrors Codex approval policy at the bot level.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BotApprovalMode {
    Untrusted,
    OnFailure,
    OnRequest,
    Never,
}

/// Message queue behaviour when multiple messages arrive.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BotQueueMode {
    /// Process one at a time, queue the rest.
    Sequential,
    /// Drop new messages while busy.
    DropWhenBusy,
    /// Interrupt current task with new message.
    Interrupt,
}

/// The action the runtime should take for an incoming message.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BotQueueAction {
    ProcessNow,
    Enqueue,
    Drop,
    Interrupt,
}

impl BotQueueMode {
    /// Chooses a deterministic action without performing any task cancellation.
    pub fn action_for(self, is_busy: bool) -> BotQueueAction {
        if !is_busy {
            return BotQueueAction::ProcessNow;
        }
        match self {
            Self::Sequential => BotQueueAction::Enqueue,
            Self::DropWhenBusy => BotQueueAction::Drop,
            Self::Interrupt => BotQueueAction::Interrupt,
        }
    }
}

/// Supported chat platform connectors.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BotPlatform {
    Qq,
    WeChat,
    Feishu,
}

/// A single platform connection. Secrets are referenced, never inlined.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BotConnection {
    pub platform: BotPlatform,
    /// Whether this connector is enabled.
    #[serde(default)]
    pub enabled: bool,
    /// Env var name holding the platform token.
    #[serde(default)]
    pub env_key: Option<String>,
    /// HCode secret reference (secret::<ns>::<key>).
    #[serde(default)]
    pub secret_ref: Option<String>,
    /// Optional bot account identifier (bot uin, app id, etc.).
    #[serde(default)]
    pub account_id: Option<String>,
    /// Optional gateway/control service endpoint.
    #[serde(default)]
    pub endpoint: Option<String>,
}

/// Runtime readiness that never claims an SDK connection exists.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BotRuntimeStatus {
    Disabled,
    MissingCredential,
    Unconnected,
}

impl BotConnection {
    /// Reports configuration readiness only; this crate never opens a platform connection.
    pub fn runtime_status(&self) -> BotRuntimeStatus {
        if !self.enabled {
            BotRuntimeStatus::Disabled
        } else if !has_credential_reference(self) {
            BotRuntimeStatus::MissingCredential
        } else {
            BotRuntimeStatus::Unconnected
        }
    }
}

/// Access control lists for who can talk to the bot.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct BotAccessControl {
    /// Allowed individual user ids.
    #[serde(default)]
    pub allowed_users: Vec<String>,
    /// Allowed group ids.
    #[serde(default)]
    pub allowed_groups: Vec<String>,
    /// Users who may approve tool executions.
    #[serde(default)]
    pub approvers: Vec<String>,
    /// Administrators with full control.
    #[serde(default)]
    pub admins: Vec<String>,
}

/// The origin identity carried by an incoming platform message.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BotSender {
    pub user_id: String,
    pub group_id: Option<String>,
}

impl BotSender {
    pub fn direct(user_id: impl Into<String>) -> Self {
        Self {
            user_id: user_id.into(),
            group_id: None,
        }
    }

    pub fn group(user_id: impl Into<String>, group_id: impl Into<String>) -> Self {
        Self {
            user_id: user_id.into(),
            group_id: Some(group_id.into()),
        }
    }
}

impl BotAccessControl {
    /// Allows only explicit user, group, or administrator matches.
    pub fn allows(&self, sender: &BotSender) -> bool {
        contains_identifier(&self.admins, &sender.user_id)
            || contains_identifier(&self.allowed_users, &sender.user_id)
            || sender
                .group_id
                .as_ref()
                .is_some_and(|group_id| contains_identifier(&self.allowed_groups, group_id))
    }

    pub fn may_approve(&self, user_id: &str) -> bool {
        contains_identifier(&self.admins, user_id) || contains_identifier(&self.approvers, user_id)
    }
}

/// A platform-scoped external conversation identifier.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct BotConversation {
    pub platform: BotPlatform,
    pub conversation_id: String,
}

impl BotConversation {
    pub fn new(platform: BotPlatform, conversation_id: impl Into<String>) -> Self {
        Self {
            platform,
            conversation_id: conversation_id.into(),
        }
    }
}

/// In-memory mapping from external conversations to Codex thread identifiers.
#[derive(Debug, Default)]
pub struct BotSessionMap {
    sessions: HashMap<BotConversation, String>,
}

impl BotSessionMap {
    /// Returns the existing thread for a conversation, or binds it once to the supplied thread.
    pub fn bind(&mut self, conversation: BotConversation, thread_id: impl Into<String>) -> &str {
        self.sessions
            .entry(conversation)
            .or_insert_with(|| thread_id.into())
    }

    pub fn thread_for(&self, conversation: &BotConversation) -> Option<&str> {
        self.sessions.get(conversation).map(String::as_str)
    }
}

/// Top-level bot configuration persisted to `bots.toml`.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct BotConfig {
    /// Master enable switch.
    #[serde(default)]
    pub enabled: bool,
    /// Default model slug used for bot-triggered turns.
    #[serde(default)]
    pub default_model: Option<String>,
    /// Default approval mode for bot-triggered turns.
    #[serde(default)]
    pub default_approval_mode: Option<BotApprovalMode>,
    /// Default workspace path for bot sessions.
    #[serde(default)]
    pub default_workspace: Option<String>,
    /// Max agent steps per bot turn.
    #[serde(default)]
    pub max_steps: Option<u32>,
    /// Debounce window in milliseconds for incoming messages.
    #[serde(default)]
    pub debounce_ms: Option<u32>,
    /// Queue behaviour.
    #[serde(default)]
    pub queue_mode: Option<BotQueueMode>,
    /// Control service address (gateway).
    #[serde(default)]
    pub control_service_url: Option<String>,
    /// Whether pairing is required before accepting messages.
    #[serde(default)]
    pub pairing_required: bool,
    #[serde(default)]
    pub access_control: BotAccessControl,
    #[serde(default)]
    pub connections: Vec<BotConnection>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BotValidationIssue {
    pub platform: Option<BotPlatform>,
    pub field: &'static str,
    pub message: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BotValidationReport {
    pub connection_count: usize,
    pub issues: Vec<BotValidationIssue>,
}

impl BotValidationReport {
    pub fn is_valid(&self) -> bool {
        self.issues.is_empty()
    }
}

pub fn parse_bot_config_toml(raw: &str) -> Result<BotConfig, toml::de::Error> {
    toml::from_str(raw)
}

pub fn serialize_bot_config_toml(config: &BotConfig) -> Result<String, toml::ser::Error> {
    toml::to_string_pretty(config)
}

pub fn validate_bot_config(config: &BotConfig) -> BotValidationReport {
    let mut issues = Vec::new();
    let mut seen_platforms = HashSet::new();

    for connection in &config.connections {
        if !seen_platforms.insert(connection.platform) {
            issues.push(BotValidationIssue {
                platform: Some(connection.platform),
                field: "platform",
                message: "同一平台只能配置一个连接".to_owned(),
            });
        }

        if let Some(env_key) = &connection.env_key
            && !is_env_var_name(env_key)
        {
            issues.push(BotValidationIssue {
                platform: Some(connection.platform),
                field: "env_key",
                message: "env_key 必须是环境变量名，不能填写真实密钥值".to_owned(),
            });
        }

        if let Some(secret_ref) = &connection.secret_ref
            && !is_secret_ref(secret_ref)
        {
            issues.push(BotValidationIssue {
                platform: Some(connection.platform),
                field: "secret_ref",
                message: "secret_ref 格式必须为 secret::<namespace>::<key>".to_owned(),
            });
        }

        // Enabled connections must reference a credential.
        if connection.enabled && !has_credential_reference(connection) {
            issues.push(BotValidationIssue {
                platform: Some(connection.platform),
                field: "env_key",
                message: "启用的连接必须通过 env_key 或 secret_ref 引用平台令牌".to_owned(),
            });
        }
    }

    if let Some(max_steps) = config.max_steps
        && max_steps == 0
    {
        issues.push(BotValidationIssue {
            platform: None,
            field: "max_steps",
            message: "最大步骤数必须大于 0".to_owned(),
        });
    }

    validate_identifiers(
        &mut issues,
        "allowed_users",
        &config.access_control.allowed_users,
    );
    validate_identifiers(
        &mut issues,
        "allowed_groups",
        &config.access_control.allowed_groups,
    );
    validate_identifiers(&mut issues, "approvers", &config.access_control.approvers);
    validate_identifiers(&mut issues, "admins", &config.access_control.admins);

    BotValidationReport {
        connection_count: config.connections.len(),
        issues,
    }
}

fn has_credential_reference(connection: &BotConnection) -> bool {
    connection
        .env_key
        .as_ref()
        .is_some_and(|v| !v.trim().is_empty())
        || connection
            .secret_ref
            .as_ref()
            .is_some_and(|v| !v.trim().is_empty())
}

fn is_env_var_name(value: &str) -> bool {
    let mut characters = value.chars();
    let Some(first) = characters.next() else {
        return false;
    };
    (first.is_ascii_alphabetic() || first == '_')
        && characters.all(|character| character.is_ascii_alphanumeric() || character == '_')
}

fn is_secret_ref(value: &str) -> bool {
    let Some(value) = value.trim().strip_prefix("secret::") else {
        return false;
    };
    let mut parts = value.split("::");
    let (Some(namespace), Some(key), None) = (parts.next(), parts.next(), parts.next()) else {
        return false;
    };
    is_secret_ref_component(namespace) && is_secret_ref_component(key)
}

fn is_secret_ref_component(value: &str) -> bool {
    !value.is_empty()
        && value
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
}

fn validate_identifiers(
    issues: &mut Vec<BotValidationIssue>,
    field: &'static str,
    identifiers: &[String],
) {
    if identifiers
        .iter()
        .any(|identifier| identifier.trim().is_empty())
    {
        issues.push(BotValidationIssue {
            platform: None,
            field,
            message: "白名单标识不能为空".to_owned(),
        });
    }
}

fn contains_identifier(identifiers: &[String], candidate: &str) -> bool {
    identifiers.iter().any(|identifier| identifier == candidate)
}

pub fn platform_label(platform: BotPlatform) -> &'static str {
    match platform {
        BotPlatform::Qq => "QQ",
        BotPlatform::WeChat => "微信",
        BotPlatform::Feishu => "飞书 / Lark",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_config_is_valid() {
        let config = BotConfig::default();
        let report = validate_bot_config(&config);
        assert!(report.is_valid());
        assert_eq!(report.connection_count, 0);
    }

    #[test]
    fn enabled_connection_without_credential_is_invalid() {
        let config = BotConfig {
            enabled: true,
            connections: vec![BotConnection {
                platform: BotPlatform::Qq,
                enabled: true,
                env_key: None,
                secret_ref: None,
                account_id: None,
                endpoint: None,
            }],
            ..Default::default()
        };
        let report = validate_bot_config(&config);
        assert!(!report.is_valid());
    }

    #[test]
    fn inline_secret_in_env_key_is_rejected() {
        let config = BotConfig {
            connections: vec![BotConnection {
                platform: BotPlatform::WeChat,
                enabled: true,
                env_key: Some("sk-abcdef".to_owned()),
                secret_ref: None,
                account_id: None,
                endpoint: None,
            }],
            ..Default::default()
        };
        let report = validate_bot_config(&config);
        assert!(!report.is_valid());
    }

    #[test]
    fn duplicate_platform_is_rejected() {
        let make = || BotConnection {
            platform: BotPlatform::Feishu,
            enabled: false,
            env_key: None,
            secret_ref: None,
            account_id: None,
            endpoint: None,
        };
        let config = BotConfig {
            connections: vec![make(), make()],
            ..Default::default()
        };
        let report = validate_bot_config(&config);
        assert!(!report.is_valid());
    }

    #[test]
    fn toml_roundtrip() {
        let config = BotConfig {
            enabled: true,
            default_model: Some("gpt-5-codex".to_owned()),
            default_approval_mode: Some(BotApprovalMode::OnRequest),
            max_steps: Some(20),
            queue_mode: Some(BotQueueMode::Sequential),
            connections: vec![BotConnection {
                platform: BotPlatform::Qq,
                enabled: true,
                env_key: Some("QQ_BOT_TOKEN".to_owned()),
                secret_ref: None,
                account_id: Some("123456".to_owned()),
                endpoint: None,
            }],
            ..Default::default()
        };
        let toml_str = serialize_bot_config_toml(&config).unwrap();
        let parsed = parse_bot_config_toml(&toml_str).unwrap();
        assert_eq!(config, parsed);
    }

    #[test]
    fn rejects_invalid_credential_references_and_empty_whitelist_entries() {
        let config = BotConfig {
            access_control: BotAccessControl {
                allowed_users: vec![" ".to_owned()],
                ..Default::default()
            },
            connections: vec![BotConnection {
                platform: BotPlatform::Qq,
                enabled: true,
                env_key: Some("sk-real-token".to_owned()),
                secret_ref: Some("secret::hcode".to_owned()),
                account_id: None,
                endpoint: None,
            }],
            ..Default::default()
        };

        let report = validate_bot_config(&config);

        assert_eq!(report.issues.len(), 3);
    }

    #[test]
    fn access_control_requires_an_explicit_user_group_or_admin_match() {
        let access_control = BotAccessControl {
            allowed_users: vec!["user-1".to_owned()],
            allowed_groups: vec!["group-1".to_owned()],
            admins: vec!["admin-1".to_owned()],
            ..Default::default()
        };

        assert!(access_control.allows(&BotSender::direct("user-1")));
        assert!(access_control.allows(&BotSender::group("user-2", "group-1")));
        assert!(access_control.allows(&BotSender::direct("admin-1")));
        assert!(!access_control.allows(&BotSender::direct("user-2")));
    }

    #[test]
    fn session_mapping_is_platform_scoped_and_stable() {
        let mut sessions = BotSessionMap::default();
        let qq = BotConversation::new(BotPlatform::Qq, "conversation-1");
        let wechat = BotConversation::new(BotPlatform::WeChat, "conversation-1");

        assert_eq!(sessions.bind(qq.clone(), "thread-1"), "thread-1");
        assert_eq!(sessions.thread_for(&qq), Some("thread-1"));
        assert_eq!(sessions.thread_for(&wechat), None);
        assert_eq!(sessions.bind(qq, "thread-2"), "thread-1");
    }

    #[test]
    fn queue_mode_selects_a_safe_action_when_busy() {
        assert_eq!(
            BotQueueMode::Sequential.action_for(true),
            BotQueueAction::Enqueue
        );
        assert_eq!(
            BotQueueMode::DropWhenBusy.action_for(true),
            BotQueueAction::Drop
        );
        assert_eq!(
            BotQueueMode::Interrupt.action_for(true),
            BotQueueAction::Interrupt
        );
    }

    #[test]
    fn configured_connections_remain_unconnected_without_a_runtime_connector() {
        let connection = BotConnection {
            platform: BotPlatform::Feishu,
            enabled: true,
            env_key: Some("FEISHU_BOT_TOKEN".to_owned()),
            secret_ref: None,
            account_id: None,
            endpoint: None,
        };

        assert_eq!(connection.runtime_status(), BotRuntimeStatus::Unconnected);
    }
}
