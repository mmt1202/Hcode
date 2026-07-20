use std::collections::HashMap;
use std::fmt;

/// A validated environment variable name that may hold a secret.
#[derive(Debug, Clone, PartialEq, Eq, Hash, serde::Serialize, serde::Deserialize)]
#[serde(try_from = "String", into = "String")]
pub struct EnvKey(String);

impl EnvKey {
    /// Parses a safe environment variable name without accepting secret-like values.
    pub fn parse(value: &str) -> Result<Self, SecretResolutionError> {
        let value = value.trim();
        if !is_env_key(value) || looks_like_secret(value) {
            return Err(SecretResolutionError::InvalidEnvKey);
        }
        Ok(Self(value.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl TryFrom<String> for EnvKey {
    type Error = SecretResolutionError;

    fn try_from(value: String) -> Result<Self, Self::Error> {
        Self::parse(&value)
    }
}

impl From<EnvKey> for String {
    fn from(value: EnvKey) -> Self {
        value.0
    }
}

impl fmt::Display for EnvKey {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

/// Secret reference pattern: `secret::<namespace>::<key>`
/// Examples:
/// - `secret::hcode::provider-deepseek`
/// - `secret::harmony::appgallery-token`
#[derive(Debug, Clone, PartialEq, Eq, Hash, serde::Serialize, serde::Deserialize)]
pub struct SecretRef {
    pub namespace: String,
    pub key: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SecretResolutionError {
    InvalidSecretRef,
    InvalidEnvKey,
    NamespaceNotFound,
    KeyNotFound,
    EnvVarNotSet(EnvKey),
}

impl fmt::Display for SecretResolutionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            SecretResolutionError::InvalidSecretRef => f.write_str("secret_ref 格式不正确"),
            SecretResolutionError::InvalidEnvKey => f.write_str("env_key 必须是环境变量名"),
            SecretResolutionError::NamespaceNotFound => f.write_str("secret_ref 命名空间未配置"),
            SecretResolutionError::KeyNotFound => f.write_str("secret_ref 未配置"),
            SecretResolutionError::EnvVarNotSet(env_key) => {
                write!(f, "环境变量 '{env_key}' 未设置")
            }
        }
    }
}

impl std::error::Error for SecretResolutionError {}

impl SecretRef {
    /// Parse a secret reference string.
    /// Format: `secret::<namespace>::<key>`
    pub fn parse(s: &str) -> Result<Self, SecretResolutionError> {
        let s = s.trim();
        if !s.starts_with("secret::") {
            return Err(SecretResolutionError::InvalidSecretRef);
        }

        let parts: Vec<&str> = s.strip_prefix("secret::").unwrap().split("::").collect();
        if parts.len() != 2 {
            return Err(SecretResolutionError::InvalidSecretRef);
        }

        let namespace = parts[0].trim();
        let key = parts[1].trim();

        if !is_secret_ref_component(namespace) || !is_secret_ref_component(key) {
            return Err(SecretResolutionError::InvalidSecretRef);
        }

        Ok(SecretRef {
            namespace: namespace.to_owned(),
            key: key.to_owned(),
        })
    }
}

impl fmt::Display for SecretRef {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "secret::{}::{}", self.namespace, self.key)
    }
}

/// A resolved secret value. It deliberately redacts itself in debug output.
pub struct ResolvedSecret(String);

impl ResolvedSecret {
    /// Borrows the value only for an immediate, caller-controlled operation.
    pub fn with_value<T>(&self, operation: impl FnOnce(&str) -> T) -> T {
        operation(&self.0)
    }
}

impl fmt::Debug for ResolvedSecret {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("ResolvedSecret(REDACTED)")
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SecretStoreValidationReport {
    pub issues: Vec<SecretStoreValidationIssue>,
}

impl SecretStoreValidationReport {
    pub fn is_valid(&self) -> bool {
        self.issues.is_empty()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SecretStoreValidationIssue {
    pub field: &'static str,
    pub message: &'static str,
}

/// Secret store configuration: maps secret_ref to env var names.
/// Stored in `CODEX_HOME/hcode/secrets.toml`:
/// ```toml
/// [hcode]
/// provider-deepseek = "DEEPSEEK_API_KEY"
/// provider-qwen = "QWEN_API_KEY"
///
/// [harmony]
/// appgallery-token = "HARMONY_APPGALLERY_TOKEN"
/// ```
#[derive(Debug, Clone, Default, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct SecretStoreConfig {
    #[serde(flatten)]
    pub namespaces: HashMap<String, HashMap<String, String>>,
}

impl SecretStoreConfig {
    /// Load from TOML string.
    pub fn from_toml(s: &str) -> Result<Self, toml::de::Error> {
        toml::from_str(s)
    }

    /// Serialize to TOML string.
    pub fn to_toml(&self) -> Result<String, toml::ser::Error> {
        toml::to_string(self)
    }

    /// Validates that persisted values are only environment variable references.
    pub fn validate(&self) -> SecretStoreValidationReport {
        let mut issues = Vec::new();
        for namespace in self.namespaces.values() {
            for env_key in namespace.values() {
                if EnvKey::parse(env_key).is_err() {
                    issues.push(SecretStoreValidationIssue {
                        field: "env_key",
                        message: "secret 存储只能保存有效的环境变量名",
                    });
                }
            }
        }
        SecretStoreValidationReport { issues }
    }

    /// Get the env var name for a secret reference.
    pub fn env_var_for_ref(&self, secret_ref: &SecretRef) -> Option<&str> {
        self.namespaces
            .get(&secret_ref.namespace)
            .and_then(|ns| ns.get(&secret_ref.key))
            .map(|s| s.as_str())
    }

    /// Set or update a secret reference mapping.
    pub fn set(&mut self, secret_ref: SecretRef, env_var: String) {
        self.namespaces
            .entry(secret_ref.namespace)
            .or_default()
            .insert(secret_ref.key, env_var);
    }

    /// Remove a secret reference mapping.
    pub fn remove(&mut self, secret_ref: &SecretRef) -> bool {
        if let Some(ns) = self.namespaces.get_mut(&secret_ref.namespace) {
            ns.remove(&secret_ref.key).is_some()
        } else {
            false
        }
    }
}

/// Resolve a secret reference to its actual value by reading the env var.
pub fn resolve_secret_ref(
    config: &SecretStoreConfig,
    secret_ref_str: &str,
) -> Result<ResolvedSecret, SecretResolutionError> {
    let secret_ref = SecretRef::parse(secret_ref_str)?;
    resolve_secret_ref_with(config, &secret_ref, |env_key| {
        std::env::var(env_key.as_str()).ok()
    })
}

/// Resolves a validated reference without exposing a secret through diagnostics.
pub fn resolve_secret_ref_with(
    config: &SecretStoreConfig,
    secret_ref: &SecretRef,
    lookup: impl FnOnce(&EnvKey) -> Option<String>,
) -> Result<ResolvedSecret, SecretResolutionError> {
    let env_var_name = config.env_var_for_ref(secret_ref).ok_or_else(|| {
        if config.namespaces.contains_key(&secret_ref.namespace) {
            SecretResolutionError::KeyNotFound
        } else {
            SecretResolutionError::NamespaceNotFound
        }
    })?;
    let env_key = EnvKey::parse(env_var_name)?;

    lookup(&env_key)
        .map(ResolvedSecret)
        .ok_or(SecretResolutionError::EnvVarNotSet(env_key))
}

fn is_env_key(value: &str) -> bool {
    let mut chars = value.chars();
    let Some(first) = chars.next() else {
        return false;
    };
    (first.is_ascii_alphabetic() || first == '_')
        && chars.all(|character| character.is_ascii_alphanumeric() || character == '_')
}

fn is_secret_ref_component(value: &str) -> bool {
    !value.is_empty()
        && value
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
}

fn looks_like_secret(value: &str) -> bool {
    let lower = value.to_ascii_lowercase();
    lower.starts_with("bearer ") || lower.contains("sk-") || lower.starts_with("ak-")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_valid() {
        let r = SecretRef::parse("secret::hcode::provider-deepseek").unwrap();
        assert_eq!(r.namespace, "hcode");
        assert_eq!(r.key, "provider-deepseek");
    }

    #[test]
    fn test_parse_invalid_prefix() {
        assert!(SecretRef::parse("hcode::provider").is_err());
    }

    #[test]
    fn test_parse_invalid_parts() {
        assert!(SecretRef::parse("secret::hcode").is_err());
        assert!(SecretRef::parse("secret::hcode::key::extra").is_err());
    }

    #[test]
    fn test_config_roundtrip() {
        let toml_str = r#"
[hcode]
provider-deepseek = "DEEPSEEK_API_KEY"

[harmony]
appgallery-token = "HARMONY_APPGALLERY_TOKEN"
"#;
        let config = SecretStoreConfig::from_toml(toml_str).unwrap();
        assert_eq!(
            config.env_var_for_ref(&SecretRef {
                namespace: "hcode".to_owned(),
                key: "provider-deepseek".to_owned()
            }),
            Some("DEEPSEEK_API_KEY")
        );
        assert_eq!(
            config.env_var_for_ref(&SecretRef {
                namespace: "harmony".to_owned(),
                key: "appgallery-token".to_owned()
            }),
            Some("HARMONY_APPGALLERY_TOKEN")
        );
    }

    #[test]
    fn test_set_and_remove() {
        let mut config = SecretStoreConfig::default();
        let secret_ref = SecretRef {
            namespace: "test".to_owned(),
            key: "my-key".to_owned(),
        };

        config.set(secret_ref.clone(), "MY_ENV_VAR".to_owned());
        assert_eq!(config.env_var_for_ref(&secret_ref), Some("MY_ENV_VAR"));

        assert!(config.remove(&secret_ref));
        assert_eq!(config.env_var_for_ref(&secret_ref), None);
    }

    #[test]
    fn rejects_invalid_environment_variable_names() {
        assert!(EnvKey::parse("BOT_TOKEN").is_ok());
        assert!(EnvKey::parse("bot-token").is_err());
        assert!(EnvKey::parse("sk-real-secret").is_err());
    }

    #[test]
    fn secret_ref_errors_do_not_echo_untrusted_input() {
        let secret = "secret::hcode::sk-super-secret-value::extra";
        let error = SecretRef::parse(secret).unwrap_err();

        assert!(!error.to_string().contains("sk-super-secret-value"));
    }

    #[test]
    fn resolved_secret_is_redacted_from_debug_output() {
        let config = SecretStoreConfig::from_toml("[hcode]\nbot-token = \"BOT_TOKEN\"").unwrap();
        let secret_ref = SecretRef::parse("secret::hcode::bot-token").unwrap();
        let resolved = resolve_secret_ref_with(&config, &secret_ref, |_| {
            Some("super-secret-value".to_owned())
        })
        .unwrap();

        assert!(!format!("{resolved:?}").contains("super-secret-value"));
    }

    #[test]
    fn secret_store_rejects_invalid_env_key_during_validation() {
        let config = SecretStoreConfig::from_toml(
            r#"
[hcode]
bot-token = "sk-super-secret-value"
"#,
        )
        .unwrap();

        assert!(!config.validate().is_valid());
    }
}
