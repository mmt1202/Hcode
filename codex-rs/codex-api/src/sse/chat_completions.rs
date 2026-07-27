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
use std::collections::BTreeMap;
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
    let mut reasoning = String::new();
    let mut active_reasoning = false;
    let mut response_id: Option<String> = None;
    let mut token_usage: Option<TokenUsage> = None;
    let mut tool_calls = BTreeMap::<usize, ToolCallAccumulator>::new();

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
            if active_reasoning
                && send_reasoning_item_done(&tx_event, &reasoning).await.is_err()
            {
                return;
            }
            if active_message && send_output_item_done(&tx_event, &text).await.is_err() {
                return;
            }

            let has_tool_calls = !tool_calls.is_empty();
            for (index, tool_call) in tool_calls {
                let item = match tool_call.into_response_item(index) {
                    Ok(item) => item,
                    Err(error) => {
                        let _ = tx_event.send(Err(error)).await;
                        return;
                    }
                };
                if send_tool_call_done(&tx_event, item).await.is_err() {
                    return;
                }
            }

            let response_id = response_id.unwrap_or_else(|| "chatcmpl-hcode".to_string());
            let _ = tx_event
                .send(Ok(ResponseEvent::Completed {
                    response_id,
                    token_usage,
                    // A function call is an intermediate sampling result. The
                    // Codex turn loop must execute it, append the tool output,
                    // and sample again before the user-facing turn is complete.
                    end_turn: Some(!has_tool_calls),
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
            if let Some(delta) = choice.delta.reasoning_content {
                if !active_reasoning {
                    active_reasoning = true;
                    if tx_event
                        .send(Ok(ResponseEvent::OutputItemAdded(reasoning_item(""))))
                        .await
                        .is_err()
                    {
                        return;
                    }
                }
                reasoning.push_str(&delta);
                if tx_event
                    .send(Ok(ResponseEvent::ReasoningContentDelta {
                        delta,
                        content_index: 0,
                    }))
                    .await
                    .is_err()
                {
                    return;
                }
            }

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

            for tool_call in choice.delta.tool_calls {
                tool_calls
                    .entry(tool_call.index)
                    .or_default()
                    .apply(tool_call);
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

async fn send_reasoning_item_done(
    tx_event: &mpsc::Sender<Result<ResponseEvent, ApiError>>,
    text: &str,
) -> Result<(), ()> {
    tx_event
        .send(Ok(ResponseEvent::OutputItemDone(reasoning_item(text))))
        .await
        .map_err(|_| ())
}

async fn send_tool_call_done(
    tx_event: &mpsc::Sender<Result<ResponseEvent, ApiError>>,
    item: ResponseItem,
) -> Result<(), ()> {
    tx_event
        .send(Ok(ResponseEvent::OutputItemAdded(item.clone())))
        .await
        .map_err(|_| ())?;
    tx_event
        .send(Ok(ResponseEvent::OutputItemDone(item)))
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

fn reasoning_item(text: &str) -> ResponseItem {
    ResponseItem::Reasoning {
        id: None,
        summary: Vec::new(),
        content: Some(vec![codex_protocol::models::ReasoningItemContent::ReasoningText {
            text: text.to_string(),
        }]),
        encrypted_content: None,
        internal_chat_message_metadata_passthrough: None,
    }
}

#[derive(Debug, Default)]
struct ToolCallAccumulator {
    id: String,
    name: String,
    arguments: String,
}

impl ToolCallAccumulator {
    fn apply(&mut self, delta: ChatCompletionsToolCallDelta) {
        if let Some(id) = delta.id {
            append_once(&mut self.id, &id);
        }
        if let Some(function) = delta.function {
            if let Some(name) = function.name {
                append_once(&mut self.name, &name);
            }
            if let Some(arguments) = function.arguments {
                self.arguments.push_str(&arguments);
            }
        }
    }

    fn into_response_item(self, index: usize) -> Result<ResponseItem, ApiError> {
        if self.name.is_empty() {
            return Err(ApiError::Stream(format!(
                "chat completion tool call at index {index} did not include a function name"
            )));
        }
        let call_id = if self.id.is_empty() {
            format!("call-hcode-{index}")
        } else {
            self.id
        };
        let arguments = if self.arguments.trim().is_empty() {
            "{}".to_string()
        } else {
            self.arguments
        };

        if self.name == "apply_patch" {
            let patch = serde_json::from_str::<serde_json::Value>(&arguments)
                .ok()
                .and_then(|value| value.get("patch").and_then(|patch| patch.as_str()).map(str::to_string))
                .ok_or_else(|| {
                    ApiError::Stream(
                        "chat completion apply_patch call did not include a string patch argument"
                            .to_string(),
                    )
                })?;
            return Ok(ResponseItem::CustomToolCall {
                id: None,
                status: None,
                call_id,
                name: self.name,
                namespace: None,
                input: patch,
                internal_chat_message_metadata_passthrough: None,
            });
        }

        Ok(ResponseItem::FunctionCall {
            id: None,
            name: self.name,
            namespace: None,
            arguments,
            call_id,
            internal_chat_message_metadata_passthrough: None,
        })
    }
}

fn append_once(target: &mut String, fragment: &str) {
    if target.is_empty() {
        target.push_str(fragment);
    } else if target != fragment && !target.ends_with(fragment) {
        target.push_str(fragment);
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
    #[allow(dead_code)]
    finish_reason: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
struct ChatCompletionsDelta {
    content: Option<String>,
    reasoning_content: Option<String>,
    #[serde(default)]
    tool_calls: Vec<ChatCompletionsToolCallDelta>,
}

#[derive(Debug, Deserialize)]
struct ChatCompletionsToolCallDelta {
    index: usize,
    id: Option<String>,
    function: Option<ChatCompletionsFunctionDelta>,
}

#[derive(Debug, Deserialize)]
struct ChatCompletionsFunctionDelta {
    name: Option<String>,
    arguments: Option<String>,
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accumulates_streamed_tool_call_fragments() {
        let mut accumulator = ToolCallAccumulator::default();
        accumulator.apply(ChatCompletionsToolCallDelta {
            index: 0,
            id: Some("call_1".to_string()),
            function: Some(ChatCompletionsFunctionDelta {
                name: Some("update_plan".to_string()),
                arguments: Some("{\"plan\":".to_string()),
            }),
        });
        accumulator.apply(ChatCompletionsToolCallDelta {
            index: 0,
            id: None,
            function: Some(ChatCompletionsFunctionDelta {
                name: None,
                arguments: Some("[]}".to_string()),
            }),
        });

        let item = accumulator
            .into_response_item(0)
            .expect("tool call should be valid");
        assert!(matches!(
            item,
            ResponseItem::FunctionCall {
                name,
                arguments,
                call_id,
                ..
            } if name == "update_plan" && arguments == "{\"plan\":[]}" && call_id == "call_1"
        ));
    }
}
