use std::io;

use axum::http::HeaderMap;
use codex_hcode_bot::BotConnection;
use codex_hcode_bot::BotPlatform;
use codex_hcode_bot::GatewayConversationKey;
use codex_hcode_bot::GatewayIncomingMessage;
use codex_hcode_bot::GatewayOutboundMessage;
use codex_hcode_bot::platform_id;
use codex_hcode_bot::split_for_platform;
use hmac::Hmac;
use hmac::Mac;
use reqwest::Client;
use serde_json::Value;
use serde_json::json;
use sha2::Sha256;

use crate::config::RuntimeCredential;

pub(crate) struct PlatformConnector {
    platform: BotPlatform,
    account_id: String,
    endpoint: String,
    credential: RuntimeCredential,
    client: Client,
}

pub(crate) struct DecodedWebhook {
    pub messages: Vec<GatewayIncomingMessage>,
    pub response: Value,
    pub cursor: Option<String>,
}

impl PlatformConnector {
    pub(crate) fn new(
        connection: &BotConnection,
        fallback_endpoint: Option<&str>,
        credential: RuntimeCredential,
    ) -> io::Result<Self> {
        let endpoint = connection
            .endpoint
            .as_deref()
            .or(fallback_endpoint)
            .filter(|value| !value.trim().is_empty())
            .ok_or_else(|| io::Error::invalid_input("bot endpoint is missing"))?;
        Ok(Self {
            platform: connection.platform,
            account_id: connection
                .account_id
                .clone()
                .unwrap_or_else(|| platform_id(connection.platform).to_owned()),
            endpoint: endpoint.trim_end_matches('/').to_owned(),
            credential,
            client: Client::new(),
        })
    }

    pub(crate) fn platform(&self) -> BotPlatform {
        self.platform
    }

    /// Verifies a control-plane pairing request without exposing the credential.
    pub(crate) fn verify_control_authorization(&self, headers: &HeaderMap) -> io::Result<()> {
        self.verify_bearer(headers)
    }

    pub(crate) fn decode_webhook(
        &self,
        headers: &HeaderMap,
        body: &[u8],
    ) -> io::Result<DecodedWebhook> {
        match self.platform {
            BotPlatform::Qq => self.decode_qq(headers, body),
            BotPlatform::WeChat => self.decode_wechat(headers, body),
            BotPlatform::Feishu => self.decode_feishu(body),
        }
    }

    pub(crate) async fn send(&self, outbound: &GatewayOutboundMessage) -> io::Result<()> {
        for part in split_for_platform(self.platform, &outbound.text) {
            let request = match self.platform {
                BotPlatform::Qq => self.client.post(format!("{}/send_msg", self.endpoint)).json(&json!({
                    "message_type": if outbound.conversation.is_group { "group" } else { "private" },
                    "user_id": (!outbound.conversation.is_group).then_some(&outbound.conversation.conversation_id),
                    "group_id": outbound.conversation.is_group.then_some(&outbound.conversation.conversation_id),
                    "message": part,
                })),
                BotPlatform::WeChat => self.client.post(format!("{}/messages", self.endpoint)).json(&json!({
                    "conversationId": outbound.conversation.conversation_id,
                    "text": part,
                    "replyToMessageId": outbound.reply_to_message_id,
                })),
                BotPlatform::Feishu => self.client.post(format!("{}/im/v1/messages?receive_id_type=chat_id", self.endpoint)).json(&json!({
                    "receive_id": outbound.conversation.conversation_id,
                    "msg_type": "text",
                    "content": serde_json::to_string(&json!({"text": part})).map_err(io::Error::other)?,
                })),
            };
            let response = self
                .credential
                .expose_to_request(|credential| request.bearer_auth(credential))
                .send()
                .await
                .map_err(io::Error::other)?;
            if !response.status().is_success() {
                return Err(io::Error::other(format!(
                    "{} gateway returned HTTP {}",
                    platform_id(self.platform),
                    response.status()
                )));
            }
        }
        Ok(())
    }

    fn decode_qq(&self, headers: &HeaderMap, body: &[u8]) -> io::Result<DecodedWebhook> {
        self.verify_bearer(headers)?;
        let payload: Value = serde_json::from_slice(body).map_err(io::Error::invalid_data)?;
        if payload.get("post_type").and_then(Value::as_str) != Some("message") {
            return Ok(empty_webhook());
        }
        let message_id = required_string_or_number(&payload, "message_id")?;
        let sender_id = required_string_or_number(&payload, "user_id")?;
        let group_id = optional_string_or_number(&payload, "group_id");
        let conversation_id = group_id.clone().unwrap_or_else(|| sender_id.clone());
        let text = payload
            .get("raw_message")
            .or_else(|| payload.get("message"))
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned();
        Ok(DecodedWebhook {
            messages: vec![GatewayIncomingMessage {
                message_id,
                conversation: GatewayConversationKey {
                    platform: self.platform,
                    account_id: self.account_id.clone(),
                    conversation_id,
                    is_group: group_id.is_some(),
                },
                sender_id,
                sender_display_name: payload
                    .pointer("/sender/nickname")
                    .and_then(Value::as_str)
                    .map(str::to_owned),
                group_id,
                text,
                received_at: payload
                    .get("time")
                    .and_then(Value::as_i64)
                    .unwrap_or_else(now),
                attachments: Vec::new(),
                reply_to_message_id: None,
            }],
            response: json!({"status": "ok"}),
            cursor: payload.get("self_id").map(Value::to_string),
        })
    }

    fn decode_wechat(&self, headers: &HeaderMap, body: &[u8]) -> io::Result<DecodedWebhook> {
        let signature = headers
            .get("x-hcode-signature")
            .and_then(|value| value.to_str().ok())
            .ok_or_else(|| {
                io::Error::new(io::ErrorKind::PermissionDenied, "missing webhook signature")
            })?;
        self.credential.expose_to_request(|credential| {
            let mut mac = Hmac::<Sha256>::new_from_slice(credential.as_bytes())
                .map_err(io::Error::invalid_input)?;
            mac.update(body);
            let signature = decode_hex(signature)?;
            mac.verify_slice(&signature).map_err(|_| {
                io::Error::new(io::ErrorKind::PermissionDenied, "invalid webhook signature")
            })
        })?;
        let payload: Value = serde_json::from_slice(body).map_err(io::Error::invalid_data)?;
        let message_id = required_any_string(&payload, &["messageId", "msgId"])?;
        let sender_id = required_any_string(&payload, &["fromUser", "senderId"])?;
        let conversation_id = optional_any_string(&payload, &["conversationId", "chatId"])
            .unwrap_or_else(|| sender_id.clone());
        Ok(DecodedWebhook {
            messages: vec![GatewayIncomingMessage {
                message_id,
                conversation: GatewayConversationKey {
                    platform: self.platform,
                    account_id: self.account_id.clone(),
                    conversation_id,
                    is_group: optional_any_string(&payload, &["groupId"]).is_some(),
                },
                sender_id,
                sender_display_name: optional_any_string(&payload, &["senderName", "fromName"]),
                group_id: optional_any_string(&payload, &["groupId", "chatId"]),
                text: optional_any_string(&payload, &["text", "content"]).unwrap_or_default(),
                received_at: payload
                    .get("timestamp")
                    .and_then(Value::as_i64)
                    .unwrap_or_else(now),
                attachments: Vec::new(),
                reply_to_message_id: optional_any_string(&payload, &["replyToMessageId"]),
            }],
            response: json!({"success": true}),
            cursor: optional_any_string(&payload, &["cursor", "sequence"]),
        })
    }

    fn decode_feishu(&self, body: &[u8]) -> io::Result<DecodedWebhook> {
        let payload: Value = serde_json::from_slice(body).map_err(io::Error::invalid_data)?;
        if let Some(challenge) = payload.get("challenge").and_then(Value::as_str) {
            self.verify_feishu_token(&payload)?;
            return Ok(DecodedWebhook {
                messages: Vec::new(),
                response: json!({"challenge": challenge}),
                cursor: None,
            });
        }
        self.verify_feishu_token(&payload)?;
        let event = payload.get("event").unwrap_or(&payload);
        let message = event.get("message").unwrap_or(event);
        let sender = event.pointer("/sender/sender_id").unwrap_or(event);
        let message_id = required_any_string(message, &["message_id", "messageId"])?;
        let sender_id = optional_any_string(sender, &["open_id", "user_id", "union_id"])
            .ok_or_else(|| io::Error::invalid_data("missing Lark sender id"))?;
        let conversation_id = required_any_string(message, &["chat_id", "chatId"])?;
        let content = optional_any_string(message, &["content", "text"]).unwrap_or_default();
        let text = serde_json::from_str::<Value>(&content)
            .ok()
            .and_then(|value| value.get("text").and_then(Value::as_str).map(str::to_owned))
            .unwrap_or(content);
        Ok(DecodedWebhook {
            messages: vec![GatewayIncomingMessage {
                message_id,
                conversation: GatewayConversationKey {
                    platform: self.platform,
                    account_id: self.account_id.clone(),
                    conversation_id: conversation_id.clone(),
                    is_group: true,
                },
                sender_id,
                sender_display_name: None,
                group_id: Some(conversation_id),
                text,
                received_at: payload
                    .pointer("/header/create_time")
                    .and_then(Value::as_str)
                    .and_then(|value| value.parse::<i64>().ok())
                    .map(|milliseconds| milliseconds / 1_000)
                    .unwrap_or_else(now),
                attachments: Vec::new(),
                reply_to_message_id: optional_any_string(message, &["parent_id", "root_id"]),
            }],
            response: json!({"code": 0}),
            cursor: payload
                .pointer("/header/event_id")
                .and_then(Value::as_str)
                .map(str::to_owned),
        })
    }

    fn verify_bearer(&self, headers: &HeaderMap) -> io::Result<()> {
        let authorization = headers
            .get(axum::http::header::AUTHORIZATION)
            .and_then(|value| value.to_str().ok())
            .ok_or_else(|| {
                io::Error::new(io::ErrorKind::PermissionDenied, "missing authorization")
            })?;
        self.credential.expose_to_request(|credential| {
            if authorization.strip_prefix("Bearer ") == Some(credential) {
                Ok(())
            } else {
                Err(io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "invalid authorization",
                ))
            }
        })
    }

    fn verify_feishu_token(&self, payload: &Value) -> io::Result<()> {
        let token = payload
            .pointer("/header/token")
            .or_else(|| payload.get("token"))
            .and_then(Value::as_str)
            .ok_or_else(|| {
                io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "missing Lark verification token",
                )
            })?;
        self.credential.expose_to_request(|credential| {
            if token == credential {
                Ok(())
            } else {
                Err(io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "invalid Lark verification token",
                ))
            }
        })
    }
}

fn empty_webhook() -> DecodedWebhook {
    DecodedWebhook {
        messages: Vec::new(),
        response: json!({"status": "ignored"}),
        cursor: None,
    }
}

fn required_string_or_number(payload: &Value, key: &str) -> io::Result<String> {
    optional_string_or_number(payload, key)
        .ok_or_else(|| io::Error::invalid_data(format!("missing `{key}`")))
}

fn optional_string_or_number(payload: &Value, key: &str) -> Option<String> {
    payload.get(key).and_then(|value| match value {
        Value::String(value) => Some(value.clone()),
        Value::Number(value) => Some(value.to_string()),
        _ => None,
    })
}

fn required_any_string(payload: &Value, keys: &[&str]) -> io::Result<String> {
    optional_any_string(payload, keys)
        .ok_or_else(|| io::Error::invalid_data(format!("missing `{}`", keys.join("/"))))
}

fn optional_any_string(payload: &Value, keys: &[&str]) -> Option<String> {
    keys.iter()
        .find_map(|key| optional_string_or_number(payload, key))
}

fn decode_hex(value: &str) -> io::Result<Vec<u8>> {
    let value = value.strip_prefix("sha256=").unwrap_or(value);
    if value.len() % 2 != 0 {
        return Err(io::Error::invalid_data("invalid signature encoding"));
    }
    (0..value.len())
        .step_by(2)
        .map(|offset| {
            u8::from_str_radix(&value[offset..offset + 2], 16).map_err(io::Error::invalid_data)
        })
        .collect()
}

fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or_default()
}
