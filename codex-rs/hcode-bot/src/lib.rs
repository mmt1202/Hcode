//! HCode Bot configuration model & validation.
//!
//! Persists bot gateway settings (QQ / WeChat / Feishu) to `bots.toml`.
//! Follows the same security invariant as `hcode-provider`: never store
//! plaintext secrets, only `secret_ref` / `env_key` references.

use serde::Deserialize;
use serde::Serialize;
use std::collections::HashSet;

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

        // Reject inline secrets masquerading as env_key.
        if let Some(env_key) = &connection.env_key
            && looks_like_secret(env_key)
        {
            issues.push(BotValidationIssue {
                platform: Some(connection.platform),
                field: "env_key",
                message: "env_key 看起来像真实密钥，请改为环境变量名或 secret_ref".to_owned(),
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

fn looks_like_secret(value: &str) -> bool {
    let lower = value.trim().to_ascii_lowercase();
    lower.starts_with("bearer ") || lower.contains("sk-") || lower.starts_with("ak-")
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
}
