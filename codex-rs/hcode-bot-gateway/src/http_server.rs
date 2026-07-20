use std::sync::Arc;

use axum::Json;
use axum::Router;
use axum::body::Bytes;
use axum::extract::Path;
use axum::extract::State;
use axum::http::HeaderMap;
use axum::http::StatusCode;
use axum::routing::get;
use axum::routing::post;
use codex_hcode_bot::parse_platform_id;
use serde::Deserialize;
use serde_json::Value;

use crate::runtime::GatewayRuntime;

pub(crate) fn router(runtime: Arc<GatewayRuntime>) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/webhooks/:platform", post(webhook))
        .route("/pair/:platform", post(pair))
        .with_state(runtime)
}

async fn health(State(runtime): State<Arc<GatewayRuntime>>) -> Json<Value> {
    Json(runtime.availability())
}

async fn webhook(
    Path(platform): Path<String>,
    State(runtime): State<Arc<GatewayRuntime>>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Json<Value>, (StatusCode, String)> {
    let platform = parse_platform_id(&platform)
        .ok_or((StatusCode::NOT_FOUND, "providerUnavailable".to_owned()))?;
    runtime
        .webhook(platform, headers, body.to_vec())
        .await
        .map(Json)
        .map_err(error_response)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PairRequest {
    account_id: String,
    conversation_id: String,
    is_group: bool,
}

async fn pair(
    Path(platform): Path<String>,
    State(runtime): State<Arc<GatewayRuntime>>,
    headers: HeaderMap,
    Json(request): Json<PairRequest>,
) -> Result<StatusCode, (StatusCode, String)> {
    let platform = parse_platform_id(&platform)
        .ok_or((StatusCode::NOT_FOUND, "providerUnavailable".to_owned()))?;
    runtime
        .verify_pairing(platform, &headers)
        .map_err(error_response)?;
    runtime
        .pair(
            platform,
            request.account_id,
            request.conversation_id,
            request.is_group,
        )
        .map_err(error_response)?;
    Ok(StatusCode::NO_CONTENT)
}

fn error_response(error: std::io::Error) -> (StatusCode, String) {
    let status = match error.kind() {
        std::io::ErrorKind::NotFound => StatusCode::SERVICE_UNAVAILABLE,
        std::io::ErrorKind::PermissionDenied => StatusCode::UNAUTHORIZED,
        std::io::ErrorKind::InvalidInput | std::io::ErrorKind::InvalidData => {
            StatusCode::BAD_REQUEST
        }
        _ => StatusCode::BAD_GATEWAY,
    };
    (status, error.to_string())
}
