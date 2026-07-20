use std::net::SocketAddr;
use std::path::PathBuf;

use codex_hcode_bot_gateway::GatewayLaunchConfig;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();
    let codex_home = std::env::var_os("CODEX_HOME")
        .map(PathBuf::from)
        .ok_or_else(|| anyhow::anyhow!("CODEX_HOME is required"))?;
    let websocket_url = std::env::var("HCODE_APP_SERVER_WS_URL")
        .map_err(|_| anyhow::anyhow!("HCODE_APP_SERVER_WS_URL is required"))?;
    let listen: SocketAddr = std::env::var("HCODE_BOT_GATEWAY_LISTEN")
        .unwrap_or_else(|_| "127.0.0.1:43180".to_owned())
        .parse()?;
    codex_hcode_bot_gateway::run_gateway(GatewayLaunchConfig {
        codex_home,
        app_server_websocket_url: websocket_url,
        app_server_auth_env: None,
        listen,
    })
    .await
}
