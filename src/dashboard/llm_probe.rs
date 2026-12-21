use std::time::{Duration, Instant};

use async_trait::async_trait;
use serde_json::{Value, json};

use super::ports::{LlmProbeSample, LlmRouterProbe};

/// A probe is a network round-trip; a hung router must not pin a request.
const PROBE_TIMEOUT: Duration = Duration::from_secs(20);
/// Small enough that the probe stays cheap, large enough that a reasoning model
/// still emits something countable.
const PROBE_MAX_TOKENS: u32 = 16;
const PROBE_PROMPT: &str = "Reply with the single word: ok";

pub struct HttpLlmRouterProbe {
    endpoint: String,
    model: String,
    api_key: String,
    client: reqwest::Client,
}

impl HttpLlmRouterProbe {
    pub fn new(base_url: &str, model: &str, api_key: &str) -> Self {
        let client = reqwest::Client::builder()
            .timeout(PROBE_TIMEOUT)
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());

        Self {
            endpoint: format!("{}/chat/completions", base_url.trim_end_matches('/')),
            model: model.to_owned(),
            api_key: api_key.to_owned(),
            client,
        }
    }
}

#[async_trait]
impl LlmRouterProbe for HttpLlmRouterProbe {
    async fn probe(&self) -> Result<LlmProbeSample, String> {
        let started_at = Instant::now();

        let response = self
            .client
            .post(&self.endpoint)
            .bearer_auth(&self.api_key)
            .json(&json!({
                "model": self.model,
                "messages": [{ "role": "user", "content": PROBE_PROMPT }],
                "max_tokens": PROBE_MAX_TOKENS,
            }))
            .send()
            .await;

        let latency_ms = started_at.elapsed().as_millis() as u64;

        let Ok(response) = response else {
            return Ok(failed(None, now_ms()));
        };

        if !response.status().is_success() {
            // A 401/403 means the key was rotated or revoked; report the router
            // unreachable rather than keeping a green lamp.
            return Ok(failed(None, now_ms()));
        }

        let Ok(body) = response.json::<Value>().await else {
            return Ok(failed(None, now_ms()));
        };

        Ok(interpret_completion(&body, &self.model, latency_ms, now_ms()))
    }
}

/// Turns a parsed completion response into the sample the dashboard reads.
///
/// Split out so the success/failure rules are testable without a network:
/// a 200 with no choices is not a working router, and a token count of zero
/// leaves `tokSpeed` unknown rather than claiming 0 tok/s.
pub fn interpret_completion(body: &Value, fallback_model: &str, latency_ms: u64, checked_at: i64) -> LlmProbeSample {
    let has_choices = body
        .get("choices")
        .and_then(|choices| choices.as_array())
        .is_some_and(|choices| !choices.is_empty());

    if !has_choices {
        return failed(Some(body), checked_at);
    }

    let completion_tokens = body
        .get("usage")
        .and_then(|usage| usage.get("completion_tokens"))
        .and_then(to_number);

    let tok_speed = match completion_tokens {
        Some(tokens) if tokens > 0.0 && latency_ms > 0 => {
            Some(round((tokens / (latency_ms as f64 / 1000.0)) * 100.0) / 100.0)
        }
        _ => None,
    };

    let model = body
        .get("model")
        .and_then(|model| model.as_str())
        .map(str::to_owned)
        .unwrap_or_else(|| fallback_model.to_owned());

    LlmProbeSample {
        ok: true,
        latency_ms: Some(latency_ms),
        model: Some(model),
        tok_speed,
        checked_at,
    }
}

fn failed(body: Option<&Value>, checked_at: i64) -> LlmProbeSample {
    let model = body
        .and_then(|body| body.get("model"))
        .and_then(|model| model.as_str())
        .map(str::to_owned);

    LlmProbeSample {
        ok: false,
        latency_ms: None,
        model,
        tok_speed: None,
        checked_at,
    }
}

fn to_number(value: &Value) -> Option<f64> {
    let parsed = match value {
        Value::Number(number) => number.as_f64(),
        Value::String(text) => text.parse::<f64>().ok(),
        _ => None,
    }?;

    parsed.is_finite().then_some(parsed)
}

fn round(value: f64) -> f64 {
    value.round()
}

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_completion_with_choices_reports_latency_and_speed() {
        let body = json!({
            "model": "free",
            "choices": [{ "message": { "content": "ok" } }],
            "usage": { "completion_tokens": 8 },
        });

        let sample = interpret_completion(&body, "fallback", 2500, 1000);

        assert!(sample.ok);
        assert_eq!(sample.model.as_deref(), Some("free"));
        assert_eq!(sample.latency_ms, Some(2500));
        assert_eq!(sample.tok_speed, Some(3.2));
        assert_eq!(sample.checked_at, 1000);
    }

    #[test]
    fn a_response_without_choices_is_not_a_working_router() {
        let body = json!({ "model": "free", "choices": [] });
        let sample = interpret_completion(&body, "fallback", 50, 1000);

        assert!(!sample.ok);
        assert_eq!(sample.model.as_deref(), Some("free"));
        assert_eq!(sample.latency_ms, None);
        assert_eq!(sample.tok_speed, None);
    }

    #[test]
    fn zero_completion_tokens_leaves_speed_unknown() {
        let body = json!({
            "choices": [{ "message": {} }],
            "usage": { "completion_tokens": 0 },
        });
        let sample = interpret_completion(&body, "free", 100, 1000);

        assert!(sample.ok);
        assert_eq!(sample.model.as_deref(), Some("free"));
        assert_eq!(sample.tok_speed, None);
    }
}
