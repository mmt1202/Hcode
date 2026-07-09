use crate::common::ResponseEvent;
use crate::common::ResponseStream;
use crate::error::ApiError;
use codex_client::ByteStream;
use codex_client::StreamResponse;
use codex_protocol::models::ContentItem;
use codex_protocol::models::ResponseItem;
use codex_protocol::protocol::TokenUsage;
use eventsource_stream::Eventsource;
use futures::StreamExt;
use serde::Deserialize;
use std::time::Duration;
use tokio::sync::mpsc;
use tokio::time::Instant;
use tokio::time::timeout;
use tracing::debug;
use tracing::trace;

const REQUEST_ID_HEADER: &str = "x-request-id";

pub fn spawn_chat_completions_stream(
    stream_response: StreamResponse,
    idle_timeout: Duration,
) -> ResponseStream {
    let upstream_request_id = stream_response
        .headers
        .get(REQUEST_ID_HEADER)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string);
    let (tx_event, rx_event) = mpsc::channel::<Result<ResponseEvent, ApiError>>(1600);
    tokio::spawn(async move {
        process_chat_completions_sse(stream_response.bytes, tx_event, idle_timeout).await;
    });

    ResponseStream {
        rx_event,
        upstream_request_id,
    }
}

async fn process_chat_completions_sse(
    stream: ByteStream,
    tx_event: mpsc::Sender<Result<ResponseEvent, ApiError>>,
    idle_timeout: Duration,
) {
    let mut stream = stream.eventsource();
    let mut text = String::new();
    let mut active_message = false;
    let mut response_id: Option<String> = None;
    let mut token_usage: Option<TokenUsage> = None;

    if tx_event.send(Ok(ResponseEvent::Created)).await.is_err() {
        return;
    }

    loop {
        let start = Instant::now();
        let response = timeout(idle_timeout, stream.next()).await;
        let sse = match response {
            Ok(Some(Ok(sse))) => sse,
            Ok(Some(Err(e))) => {
                debug!("chat completions SSE error: {e:#}");
                let _ = tx_event.send(Err(ApiError::Stream(e.to_string()))).await;
                return;
            }
            Ok(None) => {
                let _ = tx_event
                    .send(Err(ApiError::Stream(
                        "stream closed before chat.completion completed".to_string(),
                    )))
                    .await;
                return;
            }
            Err(_) => {
                let _ = tx_event
                    .send(Err(ApiError::Stream(
                        "idle timeout waiting for chat completions SSE".to_string(),
                    )))
                    .await;
                return;
            }
        };

        trace!(elapsed_ms = %start.elapsed().as_millis(), "chat completions SSE event");

        if sse.data.trim() == "[DONE]" {
            if active_message && send_output_item_done(&tx_event, &text).await.is_err() {
                return;
            }
            let response_id = response_id.unwrap_or_else(|| "chatcmpl-hcode".to_string());
            let _ = tx_event
                .send(Ok(ResponseEvent::Completed {
                    response_id,
                    token_usage,
                    end_turn: Some(true),
                }))
                .await;
            return;
        }

        let event = match serde_json::from_str::<ChatCompletionsChunk>(&sse.data) {
            Ok(event) => event,
            Err(e) => {
                debug!(
                    "failed to parse chat completions SSE event: {e}, data: {}",
                    sse.data
                );
                continue;
            }
        };

        if response_id.is_none() {
            response_id = event.id.clone();
        }
        if let Some(usage) = event.usage {
            token_usage = Some(usage.into());
        }

        for choice in event.choices {
            if let Some(delta) = choice.delta.content {
                if !active_message {
                    active_message = true;
                    if tx_event
                        .send(Ok(ResponseEvent::OutputItemAdded(assistant_message(""))))
                        .await
                        .is_err()
                    {
                        return;
                    }
                }
                text.push_str(&delta);
                if tx_event
                    .send(Ok(ResponseEvent::OutputTextDelta(delta)))
                    .await
                    .is_err()
                {
                    return;
                }
            }
        }
    }
}

async fn send_output_item_done(
    tx_event: &mpsc::Sender<Result<ResponseEvent, ApiError>>,
    text: &str,
) -> Result<(), ()> {
    tx_event
        .send(Ok(ResponseEvent::OutputItemDone(assistant_message(text))))
        .await
        .map_err(|_| ())
}

fn assistant_message(text: &str) -> ResponseItem {
    ResponseItem::Message {
        id: None,
        role: "assistant".to_string(),
        content: vec![ContentItem::OutputText {
            text: text.to_string(),
        }],
        phase: None,
        internal_chat_message_metadata_passthrough: None,
    }
}

#[derive(Debug, Deserialize)]
struct ChatCompletionsChunk {
    id: Option<String>,
    #[serde(default)]
    choices: Vec<ChatCompletionsChoice>,
    #[serde(default)]
    usage: Option<ChatCompletionsUsage>,
}

#[derive(Debug, Deserialize)]
struct ChatCompletionsChoice {
    #[serde(default)]
    delta: ChatCompletionsDelta,
}

#[derive(Debug, Default, Deserialize)]
struct ChatCompletionsDelta {
    content: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ChatCompletionsUsage {
    prompt_tokens: i64,
    completion_tokens: i64,
    total_tokens: i64,
    #[serde(default)]
    prompt_tokens_details: Option<PromptTokensDetails>,
    #[serde(default)]
    completion_tokens_details: Option<CompletionTokensDetails>,
}

#[derive(Debug, Deserialize)]
struct PromptTokensDetails {
    #[serde(default)]
    cached_tokens: i64,
}

#[derive(Debug, Deserialize)]
struct CompletionTokensDetails {
    #[serde(default)]
    reasoning_tokens: i64,
}

impl From<ChatCompletionsUsage> for TokenUsage {
    fn from(value: ChatCompletionsUsage) -> Self {
        Self {
            input_tokens: value.prompt_tokens,
            cached_input_tokens: value
                .prompt_tokens_details
                .map(|details| details.cached_tokens)
                .unwrap_or_default(),
            output_tokens: value.completion_tokens,
            reasoning_output_tokens: value
                .completion_tokens_details
                .map(|details| details.reasoning_tokens)
                .unwrap_or_default(),
            total_tokens: value.total_tokens,
        }
    }
}
