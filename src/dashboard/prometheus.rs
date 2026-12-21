use std::time::Duration;

use async_trait::async_trait;
use chrono::Utc;
use serde_json::Value;

use super::ports::PrometheusClient;

const REQUEST_TIMEOUT: Duration = Duration::from_secs(5);

pub struct PrometheusHttpClient {
    base_url: String,
    client: reqwest::Client,
}

impl PrometheusHttpClient {
    pub fn new(base_url: &str) -> Self {
        let client = reqwest::Client::builder()
            .timeout(REQUEST_TIMEOUT)
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());

        Self {
            base_url: base_url.trim_end_matches('/').to_owned(),
            client,
        }
    }

    async fn fetch_json(&self, url: &str, query: &[(&str, String)]) -> Option<Value> {
        let response = self.client.get(url).query(query).send().await.ok()?;
        response.json::<Value>().await.ok()
    }
}

#[async_trait]
impl PrometheusClient for PrometheusHttpClient {
    async fn query(&self, promql: &str) -> Option<f64> {
        let data = self
            .fetch_json(
                &format!("{}/api/v1/query", self.base_url),
                &[("query", promql.to_owned())],
            )
            .await?;

        let result = data.get("data")?.get("result")?.as_array()?;
        let first = result.first()?;
        let raw = first.get("value")?.as_array()?.get(1)?;
        parse_number(raw)
    }

    async fn query_range(&self, promql: &str, window_seconds: u64, steps: u64) -> Vec<f64> {
        let now = Utc::now().timestamp();
        let start = now - window_seconds as i64;
        let step = window_seconds.checked_div(steps).filter(|s| *s > 0).unwrap_or(1);

        let Some(data) = self
            .fetch_json(
                &format!("{}/api/v1/query_range", self.base_url),
                &[
                    ("query", promql.to_owned()),
                    ("start", start.to_string()),
                    ("end", now.to_string()),
                    ("step", step.to_string()),
                ],
            )
            .await
        else {
            return Vec::new();
        };

        let Some(values) = data
            .get("data")
            .and_then(|data| data.get("result"))
            .and_then(|result| result.as_array())
            .and_then(|result| result.first())
            .and_then(|first| first.get("values"))
            .and_then(|values| values.as_array())
        else {
            return Vec::new();
        };

        values
            .iter()
            .map(|sample| {
                sample
                    .as_array()
                    .and_then(|pair| pair.get(1))
                    .and_then(parse_number)
                    .unwrap_or(0.0)
            })
            .collect()
    }
}

fn parse_number(raw: &Value) -> Option<f64> {
    let parsed = match raw {
        Value::Number(number) => number.as_f64(),
        Value::String(text) if !text.is_empty() => text.parse::<f64>().ok(),
        _ => None,
    }?;

    parsed.is_finite().then_some(parsed)
}
