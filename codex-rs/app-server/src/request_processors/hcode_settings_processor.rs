use std::path::PathBuf;

use super::hcode_tools_processor::detect_toolchain;
use codex_app_server_protocol::ClientResponsePayload;
use codex_app_server_protocol::HcodeSettingsReadParams;
use codex_app_server_protocol::HcodeSettingsReadResponse;
use codex_app_server_protocol::HcodeToolsDetectParams;
use codex_app_server_protocol::JSONRPCErrorError;
use codex_hcode_bot::parse_bot_config_toml;
use codex_hcode_provider::parse_provider_config_toml;
use codex_hcode_secrets::SecretStoreConfig;
use codex_secrets::SecretScope;
use codex_secrets::SecretsBackendKind;
use codex_secrets::SecretsManager;

const APP_SERVER_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone)]
pub(crate) struct HcodeSettingsRequestProcessor {
    codex_home: PathBuf,
}

impl HcodeSettingsRequestProcessor {
    pub(crate) fn new(codex_home: PathBuf) -> Self {
        Self { codex_home }
    }

    pub(crate) async fn settings_read(
        &self,
        params: HcodeSettingsReadParams,
    ) -> Result<Option<ClientResponsePayload>, JSONRPCErrorError> {
        let hcode_dir = self.codex_home.join("hcode");

        // Provider config.
        let providers_path = hcode_dir.join("providers.toml");
        let (provider_config_exists, provider_count) =
            match tokio::fs::read_to_string(&providers_path).await {
                Ok(content) => {
                    let count = parse_provider_config_toml(&content)
                        .map(|c| c.providers.len())
                        .unwrap_or(0);
                    (true, count)
                }
                Err(_) => (false, 0),
            };

        // Bot config.
        let bots_path = hcode_dir.join("bots.toml");
        let (bot_config_exists, bot_connection_count) =
            match tokio::fs::read_to_string(&bots_path).await {
                Ok(content) => {
                    let count = parse_bot_config_toml(&content)
                        .map(|c| c.connections.len())
                        .unwrap_or(0);
                    (true, count)
                }
                Err(_) => (false, 0),
            };

        // Secrets.
        let secrets_path = hcode_dir.join("secrets.toml");
        let secret_ref_count: usize = match tokio::fs::read_to_string(&secrets_path).await {
            Ok(content) => SecretStoreConfig::from_toml(&content)
                .map(|c| {
                    c.namespaces
                        .values()
                        .map(std::collections::HashMap::len)
                        .sum()
                })
                .unwrap_or(0),
            Err(_) => 0,
        };
        let managed_secret_count =
            SecretsManager::new(self.codex_home.clone(), SecretsBackendKind::Local)
                .list(Some(&SecretScope::Global))
                .map(|entries| {
                    entries
                        .into_iter()
                        .filter(|entry| entry.name.as_str().starts_with("HCODE_"))
                        .count()
                })
                .unwrap_or(0);
        let secret_count = secret_ref_count + managed_secret_count;

        // Toolchain detection (reuses the tools processor logic).
        let toolchain = detect_toolchain(HcodeToolsDetectParams {
            workspace_root: params.workspace_root,
            candidate_paths: params.candidate_paths,
        });

        Ok(Some(
            HcodeSettingsReadResponse {
                app_server_version: APP_SERVER_VERSION.to_owned(),
                provider_config_exists,
                provider_count,
                bot_config_exists,
                bot_connection_count,
                secret_count,
                toolchain_workspace_root: toolchain.workspace_root,
                toolchain_reports: toolchain.reports,
                toolchain_summary: toolchain.summary,
            }
            .into(),
        ))
    }
}
