use std::collections::HashMap;

/// Secret reference pattern: `secret::<namespace>::<key>`
/// Examples:
/// - `secret::hcode::provider-deepseek`
/// - `secret::harmony::appgallery-token`
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SecretRef {
    pub namespace: String,
    pub key: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SecretResolutionError {
    InvalidFormat(String),
    NamespaceNotFound(String),
    KeyNotFound { namespace: String, key: String },
    EnvVarNotSet(String),
}

impl std::fmt::Display for SecretResolutionError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SecretResolutionError::InvalidFormat(s) => {
                write!(f, "secret_ref 格式不正确: {}", s)
            }
            SecretResolutionError::NamespaceNotFound(ns) => {
                write!(f, "命名空间 '{}' 未配置", ns)
            }
            SecretResolutionError::KeyNotFound { namespace, key } => {
                write!(f, "密钥 '{}::{}' 未找到", namespace, key)
            }
            SecretResolutionError::EnvVarNotSet(var) => {
                write!(f, "环境变量 '{}' 未设置", var)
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
            return Err(SecretResolutionError::InvalidFormat(
                "secret_ref 必须以 'secret::' 开头".to_owned(),
            ));
        }

        let parts: Vec<&str> = s.strip_prefix("secret::").unwrap().split("::").collect();
        if parts.len() != 2 {
            return Err(SecretResolutionError::InvalidFormat(
                "secret_ref 格式: secret::<namespace>::<key>".to_owned(),
            ));
        }

        let namespace = parts[0].trim();
        let key = parts[1].trim();

        if namespace.is_empty() || key.is_empty() {
            return Err(SecretResolutionError::InvalidFormat(
                "namespace 和 key 不能为空".to_owned(),
            ));
        }

        Ok(SecretRef {
            namespace: namespace.to_owned(),
            key: key.to_owned(),
        })
    }

    pub fn to_string(&self) -> String {
        format!("secret::{}::{}", self.namespace, self.key)
    }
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
) -> Result<String, SecretResolutionError> {
    let secret_ref = SecretRef::parse(secret_ref_str)?;

    let env_var_name = config
        .env_var_for_ref(&secret_ref)
        .ok_or_else(|| {
            if config.namespaces.contains_key(&secret_ref.namespace) {
                SecretResolutionError::KeyNotFound {
                    namespace: secret_ref.namespace.clone(),
                    key: secret_ref.key.clone(),
                }
            } else {
                SecretResolutionError::NamespaceNotFound(secret_ref.namespace.clone())
            }
        })?;

    std::env::var(env_var_name)
        .map_err(|_| SecretResolutionError::EnvVarNotSet(env_var_name.to_owned()))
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
}
