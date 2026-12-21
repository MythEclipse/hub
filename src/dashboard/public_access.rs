use serde_json::json;

use super::model::PublicAccess;

/// Builds the credentials block the portfolio publishes.
///
/// The `curl` is assembled from the same fields rendered beside it, so a
/// rotated key or renamed model cannot leave the example pointing at a request
/// that no longer works.
pub fn build_public_access(base_url: &str, model: &str, api_key: &str) -> PublicAccess {
    let body = json!({
        "model": model,
        "messages": [{ "role": "user", "content": "Halo" }],
    });
    let body = serde_json::to_string(&body).expect("the request body is always valid JSON");

    let curl = [
        format!("curl -X POST \"{base_url}/chat/completions\" \\"),
        "  -H \"Content-Type: application/json\" \\".to_owned(),
        format!("  -H \"Authorization: Bearer {api_key}\" \\"),
        format!("  -d '{body}'"),
    ]
    .join("\n");

    PublicAccess {
        base_url: base_url.to_owned(),
        model: model.to_owned(),
        api_key: api_key.to_owned(),
        curl,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const BASE: &str = "https://ai.asepharyana.my.id/v1";
    const MODEL: &str = "free";
    const KEY: &str = "sk-test-key";

    #[test]
    fn builds_the_example_from_the_same_fields_it_publishes() {
        let access = build_public_access(BASE, MODEL, KEY);

        assert_eq!(access.base_url, BASE);
        assert_eq!(access.model, MODEL);
        assert_eq!(access.api_key, KEY);
        assert!(access.curl.contains(&format!("{BASE}/chat/completions")));
        assert!(access.curl.contains(&format!("Bearer {KEY}")));
    }

    #[test]
    fn keeps_the_request_body_valid_json() {
        let access = build_public_access(BASE, MODEL, KEY);
        let body_start = access.curl.find("-d '").expect("the example must carry a -d body") + 4;
        let body_end = access.curl.rfind('\'').expect("the -d body is quoted");
        let body: Value = serde_json::from_str(&access.curl[body_start..body_end]).unwrap();

        assert_eq!(body["model"], MODEL);
        assert_eq!(body["messages"][0]["role"], "user");
        assert_eq!(body["messages"][0]["content"], "Halo");
    }
}
