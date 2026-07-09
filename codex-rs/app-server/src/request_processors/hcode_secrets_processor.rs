use crate::error_code::internal_error;
use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeSecretEntry;
use codex_app_server_protocol::HcodeSecretLookup;
use codex_app_server_protocol::HcodeSecretValueDeleteParams;
use codex_app_server_protocol::HcodeSecretValueDeleteResponse;
use codex_app_server_protocol::HcodeSecretValueSource;
use codex_app_server_protocol::HcodeSecretValueStatus;
use codex_app_server_protocol::HcodeSecretValueStatusParams;
use codex_app_server_protocol::HcodeSecretValueStatusResponse;
use codex_app_server_protocol::HcodeSecretValueWriteParams;
use codex_app_server_protocol::HcodeSecretValueWriteResponse;
use codex_app_server_protocol::HcodeSecretsReadParams;
use codex_app_server_protocol::HcodeSecretsReadResponse;
use codex_app_server_protocol::HcodeSecretsWriteParams;
use codex_app_server_protocol::HcodeSecretsWriteResponse;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_secrets::SecretRef;
use codex_hcode_secrets::SecretStoreConfig;
use codex_secrets::SecretName;
use codex_secrets::SecretScope;
use codex_secrets::SecretsBackendKind;
use codex_secrets::SecretsManager;
use std::path::PathBuf;

#[derive(Clone, Default)]
pub(crate) struct HcodeSecretsRequestProcessor {
    codex_home: PathBuf,
}

impl HcodeSecretsRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        Self { codex_home }
    }

    fn secrets_path(&self) -> PathBuf {
        self.codex_home.join("hcode").join("secrets.toml")
    }

    pub(crate) async fn secrets_read(
        &self,
        _params: HcodeSecretsReadParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let secrets_path = self.secrets_path();
        let config = if secrets_path.exists() {
            let content = std::fs::read_to_string(&secrets_path)
                .map_err(|e| invalid_request(format!("无法读取 secrets.toml: {e}")))?;
            SecretStoreConfig::from_toml(&content)
                .map_err(|e| invalid_request(format!("secrets.toml 格式错误: {e}")))?
        } else {
            SecretStoreConfig::default()
        };

        let mut secrets = Vec::new();
        for (namespace, keys) in &config.namespaces {
            for (key, env_var) in keys {
                secrets.push(HcodeSecretEntry {
                    namespace: namespace.clone(),
                    key: key.clone(),
                    env_var: env_var.clone(),
                });
            }
        }

        Ok(Some(HcodeSecretsReadResponse { secrets }.into()))
    }

    pub(crate) async fn secrets_write(
        &self,
        params: HcodeSecretsWriteParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let secrets_path = self.secrets_path();
        let mut config = if secrets_path.exists() {
            let content = std::fs::read_to_string(&secrets_path)
                .map_err(|e| invalid_request(format!("无法读取 secrets.toml: {e}")))?;
            SecretStoreConfig::from_toml(&content)
                .map_err(|e| invalid_request(format!("secrets.toml 格式错误: {e}")))?
        } else {
            SecretStoreConfig::default()
        };

        for entry in &params.secrets {
            let secret_ref = SecretRef {
                namespace: entry.namespace.clone(),
                key: entry.key.clone(),
            };
            config.set(secret_ref, entry.env_var.clone());
        }

        std::fs::create_dir_all(secrets_path.parent().unwrap())
            .map_err(|e| invalid_request(format!("无法创建 hcode 目录: {e}")))?;

        let toml_content = config
            .to_toml()
            .map_err(|e| invalid_request(format!("序列化 TOML 失败: {e}")))?;

        std::fs::write(&secrets_path, toml_content)
            .map_err(|e| invalid_request(format!("无法写入 secrets.toml: {e}")))?;

        Ok(Some(
            HcodeSecretsWriteResponse {
                written_count: params.secrets.len(),
            }
            .into(),
        ))
    }

    pub(crate) async fn secret_value_write(
        &self,
        params: HcodeSecretValueWriteParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        validate_secret_part("namespace", &params.namespace)?;
        validate_secret_part("key", &params.key)?;
        if params.value.trim().is_empty() {
            return Err(invalid_request("secret value must not be empty"));
        }

        let name = managed_secret_name(&params.namespace, &params.key)?;
        let manager = managed_secrets_manager(&self.codex_home);
        manager
            .set(&SecretScope::Global, &name, &params.value)
            .map_err(|err| internal_error(format!("写入本机加密 secret 失败: {err}")))?;

        Ok(Some(
            HcodeSecretValueWriteResponse {
                secret_ref: canonical_secret_ref(&params.namespace, &params.key),
                stored: true,
            }
            .into(),
        ))
    }

    pub(crate) async fn secret_value_delete(
        &self,
        params: HcodeSecretValueDeleteParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        validate_secret_part("namespace", &params.namespace)?;
        validate_secret_part("key", &params.key)?;

        let name = managed_secret_name(&params.namespace, &params.key)?;
        let manager = managed_secrets_manager(&self.codex_home);
        let deleted = manager
            .delete(&SecretScope::Global, &name)
            .map_err(|err| internal_error(format!("删除本机加密 secret 失败: {err}")))?;

        Ok(Some(
            HcodeSecretValueDeleteResponse {
                secret_ref: canonical_secret_ref(&params.namespace, &params.key),
                deleted,
            }
            .into(),
        ))
    }

    pub(crate) async fn secret_value_status(
        &self,
        params: HcodeSecretValueStatusParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let config = self.read_ref_config()?;
        let manager = managed_secrets_manager(&self.codex_home);
        let mut statuses = Vec::with_capacity(params.secrets.len());

        for lookup in params.secrets {
            validate_secret_part("namespace", &lookup.namespace)?;
            validate_secret_part("key", &lookup.key)?;
            statuses.push(secret_status_for_lookup(&manager, &config, lookup)?);
        }

        Ok(Some(HcodeSecretValueStatusResponse { statuses }.into()))
    }

    fn read_ref_config(&self) -> Result<SecretStoreConfig, JSONRPCErrorError> {
        let secrets_path = self.secrets_path();
        if !secrets_path.exists() {
            return Ok(SecretStoreConfig::default());
        }

        let content = std::fs::read_to_string(&secrets_path)
            .map_err(|e| invalid_request(format!("无法读取 secrets.toml: {e}")))?;
        SecretStoreConfig::from_toml(&content)
            .map_err(|e| invalid_request(format!("secrets.toml 格式错误: {e}")))
    }
}

pub(crate) enum ParsedHcodeSecretRef {
    Managed { namespace: String, key: String },
    EnvVar(String),
}

pub(crate) fn parse_hcode_secret_ref(raw: &str) -> Result<ParsedHcodeSecretRef, JSONRPCErrorError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(invalid_request("secret_ref must not be empty"));
    }

    if let Some(env_var) = trimmed.strip_prefix("env:") {
        validate_env_var_name(env_var)?;
        return Ok(ParsedHcodeSecretRef::EnvVar(env_var.to_owned()));
    }

    if let Some(rest) = trimmed.strip_prefix("secret::") {
        let parts = rest.split("::").collect::<Vec<_>>();
        if parts.len() != 2 {
            return Err(invalid_request(
                "secret_ref 格式必须是 secret::<namespace>::<key>",
            ));
        }
        validate_secret_part("namespace", parts[0])?;
        validate_secret_part("key", parts[1])?;
        return Ok(ParsedHcodeSecretRef::Managed {
            namespace: parts[0].to_owned(),
            key: parts[1].to_owned(),
        });
    }

    if let Some((namespace, key)) = trimmed.split_once('/') {
        validate_secret_part("namespace", namespace)?;
        validate_secret_part("key", key)?;
        return Ok(ParsedHcodeSecretRef::Managed {
            namespace: namespace.to_owned(),
            key: key.to_owned(),
        });
    }

    Err(invalid_request(
        "secret_ref 需要使用 secret::<namespace>::<key>、namespace/key 或 env:ENV_VAR",
    ))
}

pub(crate) fn resolve_hcode_secret_ref(
    codex_home: &std::path::Path,
    raw: &str,
) -> Result<String, JSONRPCErrorError> {
    match parse_hcode_secret_ref(raw)? {
        ParsedHcodeSecretRef::EnvVar(env_var) => std::env::var(&env_var)
            .map_err(|_| invalid_request(format!("secret_ref 引用的环境变量 {env_var} 未设置"))),
        ParsedHcodeSecretRef::Managed { namespace, key } => {
            let name = managed_secret_name(&namespace, &key)?;
            let manager = managed_secrets_manager(codex_home);
            if let Some(value) = manager
                .get(&SecretScope::Global, &name)
                .map_err(|err| internal_error(format!("读取本机加密 secret 失败: {err}")))?
            {
                return Ok(value);
            }

            let secrets_path = codex_home.join("hcode").join("secrets.toml");
            if secrets_path.exists() {
                let content = std::fs::read_to_string(&secrets_path)
                    .map_err(|err| invalid_request(format!("无法读取 secrets.toml: {err}")))?;
                let config = SecretStoreConfig::from_toml(&content)
                    .map_err(|err| invalid_request(format!("secrets.toml 格式错误: {err}")))?;
                let secret_ref = SecretRef {
                    namespace: namespace.clone(),
                    key: key.clone(),
                };
                if let Some(env_var) = config.env_var_for_ref(&secret_ref) {
                    return std::env::var(env_var).map_err(|_| {
                        invalid_request(format!(
                            "{} 引用的环境变量 {env_var} 未设置",
                            canonical_secret_ref(&namespace, &key)
                        ))
                    });
                }
            }

            Err(invalid_request(format!(
                "{} 尚未写入本机加密 secrets",
                canonical_secret_ref(&namespace, &key)
            )))
        }
    }
}

pub(crate) fn canonical_secret_ref(namespace: &str, key: &str) -> String {
    format!("secret::{namespace}::{key}")
}

pub(crate) fn managed_secret_name(
    namespace: &str,
    key: &str,
) -> Result<SecretName, JSONRPCErrorError> {
    let encoded = format!(
        "HCODE_{}__{}",
        encode_secret_name_part(namespace)?,
        encode_secret_name_part(key)?
    );
    SecretName::new(&encoded)
        .map_err(|err| invalid_request(format!("无法生成本机 secret 名称: {err}")))
}

fn managed_secrets_manager(codex_home: &std::path::Path) -> SecretsManager {
    SecretsManager::new(codex_home.to_path_buf(), SecretsBackendKind::Local)
}

fn secret_status_for_lookup(
    manager: &SecretsManager,
    config: &SecretStoreConfig,
    lookup: HcodeSecretLookup,
) -> Result<HcodeSecretValueStatus, JSONRPCErrorError> {
    let name = managed_secret_name(&lookup.namespace, &lookup.key)?;
    let managed = manager
        .get(&SecretScope::Global, &name)
        .map_err(|err| internal_error(format!("读取本机加密 secret 状态失败: {err}")))?
        .is_some();

    let source = if managed {
        HcodeSecretValueSource::ManagedSecret
    } else {
        let secret_ref = SecretRef {
            namespace: lookup.namespace.clone(),
            key: lookup.key.clone(),
        };
        match config.env_var_for_ref(&secret_ref) {
            Some(env_var) if std::env::var(env_var).is_ok() => {
                HcodeSecretValueSource::EnvironmentVariable
            }
            _ => HcodeSecretValueSource::Missing,
        }
    };
    let configured = !matches!(source, HcodeSecretValueSource::Missing);

    Ok(HcodeSecretValueStatus {
        namespace: lookup.namespace.clone(),
        key: lookup.key.clone(),
        secret_ref: canonical_secret_ref(&lookup.namespace, &lookup.key),
        configured,
        source,
    })
}

fn encode_secret_name_part(raw: &str) -> Result<String, JSONRPCErrorError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(invalid_request("secret namespace/key must not be empty"));
    }

    let mut encoded = String::new();
    for byte in trimmed.bytes() {
        match byte {
            b'A'..=b'Z' | b'0'..=b'9' | b'_' => encoded.push(byte as char),
            b'a'..=b'z' => encoded.push((byte as char).to_ascii_uppercase()),
            _ => encoded.push_str(&format!("_X{byte:02X}")),
        }
    }
    Ok(encoded)
}

fn validate_secret_part(field: &str, value: &str) -> Result<(), JSONRPCErrorError> {
    if value.trim().is_empty() {
        return Err(invalid_request(format!("{field} must not be empty")));
    }
    if value.contains("::") {
        return Err(invalid_request(format!("{field} must not contain `::`")));
    }
    Ok(())
}

fn validate_env_var_name(value: &str) -> Result<(), JSONRPCErrorError> {
    let valid = !value.trim().is_empty()
        && value
            .chars()
            .all(|ch| ch.is_ascii_uppercase() || ch.is_ascii_digit() || ch == '_');
    if valid {
        Ok(())
    } else {
        Err(invalid_request(
            "env: secret_ref 必须引用只包含 A-Z、0-9、_ 的环境变量名",
        ))
    }
}
