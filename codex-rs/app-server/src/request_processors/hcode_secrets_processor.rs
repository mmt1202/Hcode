use crate::error_code::invalid_request;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeSecretEntry;
use codex_app_server_protocol::HcodeSecretsReadParams;
use codex_app_server_protocol::HcodeSecretsReadResponse;
use codex_app_server_protocol::HcodeSecretsWriteParams;
use codex_app_server_protocol::HcodeSecretsWriteResponse;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_secrets::SecretRef;
use codex_hcode_secrets::SecretStoreConfig;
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
                .map_err(|e| invalid_request(format!("无法读取 secrets.toml: {}", e)))?;
            SecretStoreConfig::from_toml(&content)
                .map_err(|e| invalid_request(format!("secrets.toml 格式错误: {}", e)))?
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
                .map_err(|e| invalid_request(format!("无法读取 secrets.toml: {}", e)))?;
            SecretStoreConfig::from_toml(&content)
                .map_err(|e| invalid_request(format!("secrets.toml 格式错误: {}", e)))?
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
            .map_err(|e| invalid_request(format!("无法创建 hcode 目录: {}", e)))?;

        let toml_content = config
            .to_toml()
            .map_err(|e| invalid_request(format!("序列化 TOML 失败: {}", e)))?;

        std::fs::write(&secrets_path, toml_content)
            .map_err(|e| invalid_request(format!("无法写入 secrets.toml: {}", e)))?;

        Ok(Some(
            HcodeSecretsWriteResponse {
                written_count: params.secrets.len(),
            }
            .into(),
        ))
    }
}
