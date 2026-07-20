use std::fs;
use std::io;
use std::net::SocketAddr;
use std::path::Path;
use std::path::PathBuf;

use codex_hcode_bot::BotConfig;
use codex_hcode_bot::parse_bot_config_toml;
use codex_hcode_secrets::EnvKey;
use codex_hcode_secrets::SecretStoreConfig;
use codex_hcode_secrets::resolve_secret_ref;

#[derive(Debug, Clone)]
pub struct GatewayLaunchConfig {
    pub codex_home: PathBuf,
    pub app_server_websocket_url: String,
    pub app_server_auth_env: Option<EnvKey>,
    pub listen: SocketAddr,
}

impl GatewayLaunchConfig {
    pub fn bot_config_path(&self) -> PathBuf {
        self.codex_home.join("hcode").join("bots.toml")
    }

    pub fn secret_config_path(&self) -> PathBuf {
        self.codex_home.join("hcode").join("secrets.toml")
    }

    pub fn state_path(&self) -> PathBuf {
        self.codex_home
            .join("hcode")
            .join("bot-gateway")
            .join("state.json")
    }

    pub fn status_path(&self) -> PathBuf {
        self.codex_home
            .join("hcode")
            .join("bot-gateway")
            .join("status.json")
    }

    pub fn load_bot_config(&self) -> io::Result<BotConfig> {
        let raw = fs::read_to_string(self.bot_config_path())?;
        parse_bot_config_toml(&raw).map_err(io::Error::invalid_data)
    }

    pub fn load_secret_store(&self) -> io::Result<SecretStoreConfig> {
        match fs::read_to_string(self.secret_config_path()) {
            Ok(raw) => SecretStoreConfig::from_toml(&raw).map_err(io::Error::invalid_data),
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                Ok(SecretStoreConfig::default())
            }
            Err(error) => Err(error),
        }
    }

    pub fn app_server_auth_token(&self) -> io::Result<Option<String>> {
        self.app_server_auth_env
            .as_ref()
            .map(|key| {
                std::env::var(key.as_str()).map_err(|_| {
                    io::Error::new(
                        io::ErrorKind::NotFound,
                        "app-server auth environment variable is not set",
                    )
                })
            })
            .transpose()
    }
}

pub(crate) struct RuntimeCredential(String);

impl RuntimeCredential {
    pub(crate) fn from_connection(
        connection_env_key: Option<&str>,
        secret_ref: Option<&str>,
        secret_store: &SecretStoreConfig,
    ) -> io::Result<Self> {
        if let Some(env_key) = connection_env_key {
            let env_key = EnvKey::parse(env_key).map_err(io::Error::invalid_input)?;
            return std::env::var(env_key.as_str())
                .map(Self)
                .map_err(|_| io::Error::new(io::ErrorKind::NotFound, "bot credential is not set"));
        }
        let secret_ref = secret_ref.ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::NotFound,
                "bot credential reference is missing",
            )
        })?;
        let resolved = resolve_secret_ref(secret_store, secret_ref).map_err(io::Error::other)?;
        Ok(resolved.with_value(|value| Self(value.to_owned())))
    }

    pub(crate) fn expose_to_request<T>(&self, operation: impl FnOnce(&str) -> T) -> T {
        operation(&self.0)
    }
}

impl std::fmt::Debug for RuntimeCredential {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str("RuntimeCredential(REDACTED)")
    }
}

pub(crate) fn require_absolute_workspace(path: &str) -> io::Result<&Path> {
    let path = Path::new(path);
    if path.is_absolute() {
        Ok(path)
    } else {
        Err(io::Error::invalid_input(
            "bot default_workspace must be an absolute path",
        ))
    }
}
