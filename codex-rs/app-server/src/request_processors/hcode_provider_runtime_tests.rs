use serde_json::Value as JsonValue;
use serde_json::json;

use super::remove_null_fields;

#[test]
fn remove_null_fields_prunes_nested_objects_before_toml_overlay() {
    let mut value = json!({
        "name": "DeepSeek",
        "baseUrl": "https://api.deepseek.com/v1",
        "envKey": "HCODE_DEEPSEEK_API_KEY",
        "auth": null,
        "nested": {
            "keep": true,
            "drop": null
        },
        "array": [
            { "keep": "value", "drop": null },
            null
        ]
    });

    remove_null_fields(&mut value);

    assert_eq!(
        value,
        json!({
            "name": "DeepSeek",
            "baseUrl": "https://api.deepseek.com/v1",
            "envKey": "HCODE_DEEPSEEK_API_KEY",
            "nested": {
                "keep": true
            },
            "array": [
                { "keep": "value" },
                JsonValue::Null
            ]
        })
    );
}
