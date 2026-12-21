use std::sync::{Arc, Mutex};

use super::model::LlmMetrics;
use super::ports::{LlmProbeSample, LlmRouterProbe, LlmTelemetryReader};

/// Turns a probe that costs a real network round-trip into a reading the
/// dashboard can ask for on every poll.
///
/// Three constraints shape this:
/// 1. The overview must never wait on the router: `read()` returns the last
///    sample and never awaits a call in flight.
/// 2. A poll every 15 s must not become a probe every 15 s: the sample is
///    reused until `ttl_ms` has passed.
/// 3. No sample is not a healthy router: before the first probe lands every
///    field is null.
pub struct LlmTelemetry {
    probe: Arc<dyn LlmRouterProbe>,
    ttl_ms: i64,
    now: Arc<dyn Fn() -> i64 + Send + Sync>,
    state: Arc<Mutex<TelemetryState>>,
}

#[derive(Default)]
struct TelemetryState {
    last: Option<LlmProbeSample>,
    in_flight: bool,
}

impl LlmTelemetry {
    pub fn new(probe: Arc<dyn LlmRouterProbe>, ttl_ms: i64) -> Self {
        Self::with_clock(probe, ttl_ms, Arc::new(|| chrono::Utc::now().timestamp_millis()))
    }

    pub fn with_clock(probe: Arc<dyn LlmRouterProbe>, ttl_ms: i64, now: Arc<dyn Fn() -> i64 + Send + Sync>) -> Self {
        Self {
            probe,
            ttl_ms,
            now,
            state: Arc::new(Mutex::new(TelemetryState::default())),
        }
    }

    /// Last known reading. Never blocks on the network.
    pub fn read(&self) -> LlmMetrics {
        self.refresh();

        let state = self.state.lock().expect("telemetry state lock poisoned");
        match &state.last {
            None => LlmMetrics::no_sample(),
            Some(sample) => sample.metrics(),
        }
    }

    /// Starts a probe when the sample is stale and none is running.
    pub fn refresh(&self) {
        let mut state = self.state.lock().expect("telemetry state lock poisoned");

        if state.in_flight {
            return;
        }

        let now = (self.now)();
        if let Some(last) = &state.last
            && now - last.checked_at < self.ttl_ms
        {
            return;
        }

        state.in_flight = true;
        drop(state);

        let probe = self.probe.clone();
        let state = self.state.clone();
        let now = self.now.clone();

        tokio::spawn(async move {
            let sample = match probe.probe().await {
                Ok(sample) => sample,
                Err(_) => LlmProbeSample {
                    ok: false,
                    latency_ms: None,
                    model: None,
                    tok_speed: None,
                    checked_at: now(),
                },
            };

            let mut state = state.lock().expect("telemetry state lock poisoned");
            state.last = Some(sample);
            state.in_flight = false;
        });
    }
}

impl LlmTelemetryReader for LlmTelemetry {
    fn read(&self) -> LlmMetrics {
        LlmTelemetry::read(self)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};

    use async_trait::async_trait;
    use tokio::sync::Notify;

    use super::*;

    struct CountingProbe {
        calls: AtomicUsize,
        gate: Option<Arc<Notify>>,
    }

    #[async_trait]
    impl LlmRouterProbe for CountingProbe {
        async fn probe(&self) -> Result<LlmProbeSample, String> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            if let Some(gate) = &self.gate {
                gate.notified().await;
            }
            Ok(LlmProbeSample {
                ok: true,
                latency_ms: Some(2500),
                model: Some("free".to_owned()),
                tok_speed: Some(3.2),
                checked_at: 0,
            })
        }
    }

    struct RejectingProbe;

    #[async_trait]
    impl LlmRouterProbe for RejectingProbe {
        async fn probe(&self) -> Result<LlmProbeSample, String> {
            Err("boom".to_owned())
        }
    }

    #[tokio::test]
    async fn reports_nulls_before_the_first_probe_lands() {
        let probe = Arc::new(CountingProbe {
            calls: AtomicUsize::new(0),
            gate: Some(Arc::new(Notify::new())),
        });
        let telemetry = LlmTelemetry::with_clock(probe, 60_000, Arc::new(|| 0));

        let reading = telemetry.read();

        assert_eq!(reading.reachable, None);
        assert_eq!(reading.model, None);
        assert_eq!(reading.latency_ms, None);
        assert_eq!(reading.tok_speed, None);
        assert_eq!(reading.checked_at, None);
    }

    #[tokio::test]
    async fn returns_the_sample_without_awaiting_the_probe_in_flight() {
        let gate = Arc::new(Notify::new());
        let probe = Arc::new(CountingProbe {
            calls: AtomicUsize::new(0),
            gate: Some(gate.clone()),
        });
        let telemetry = LlmTelemetry::with_clock(probe, 60_000, Arc::new(|| 1000));

        assert_eq!(telemetry.read().reachable, None);

        gate.notify_one();
        tokio::task::yield_now().await;
        tokio::task::yield_now().await;

        let second = telemetry.read();
        assert_eq!(second.reachable, Some(true));
        assert_eq!(second.model.as_deref(), Some("free"));
    }

    #[tokio::test]
    async fn reuses_a_fresh_sample_instead_of_probing_on_every_poll() {
        let calls = Arc::new(AtomicUsize::new(0));
        struct SharedProbe(Arc<AtomicUsize>);
        #[async_trait]
        impl LlmRouterProbe for SharedProbe {
            async fn probe(&self) -> Result<LlmProbeSample, String> {
                self.0.fetch_add(1, Ordering::SeqCst);
                Ok(LlmProbeSample {
                    ok: true,
                    latency_ms: Some(2500),
                    model: Some("free".to_owned()),
                    tok_speed: Some(3.2),
                    checked_at: 0,
                })
            }
        }

        let clock = Arc::new(AtomicI64::new(0));
        let clock_for_now = clock.clone();
        let telemetry = LlmTelemetry::with_clock(
            Arc::new(SharedProbe(calls.clone())),
            60_000,
            Arc::new(move || clock_for_now.load(Ordering::SeqCst)),
        );

        telemetry.read();
        tokio::task::yield_now().await;
        tokio::task::yield_now().await;

        for _ in 0..4 {
            clock.fetch_add(10_000, Ordering::SeqCst);
            telemetry.read();
            tokio::task::yield_now().await;
            tokio::task::yield_now().await;
        }
        assert_eq!(calls.load(Ordering::SeqCst), 1);

        clock.fetch_add(60_000, Ordering::SeqCst);
        telemetry.read();
        tokio::task::yield_now().await;
        tokio::task::yield_now().await;
        assert_eq!(calls.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn does_not_start_a_second_probe_while_one_is_running() {
        let probe = Arc::new(CountingProbe {
            calls: AtomicUsize::new(0),
            gate: Some(Arc::new(Notify::new())),
        });
        let telemetry = LlmTelemetry::with_clock(probe.clone(), 60_000, Arc::new(|| 0));

        telemetry.read();
        telemetry.read();
        telemetry.read();
        tokio::task::yield_now().await;
        tokio::task::yield_now().await;

        assert_eq!(probe.calls.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn records_a_rejection_as_an_unreachable_sample() {
        let telemetry = LlmTelemetry::with_clock(Arc::new(RejectingProbe), 60_000, Arc::new(|| 500));

        telemetry.read();
        tokio::task::yield_now().await;
        tokio::task::yield_now().await;
        tokio::task::yield_now().await;

        let reading = telemetry.read();
        assert_eq!(reading.reachable, Some(false));
        assert_eq!(reading.latency_ms, None);
        assert_eq!(reading.checked_at, Some(500));
    }
}
