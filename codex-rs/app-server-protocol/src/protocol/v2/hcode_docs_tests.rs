use super::*;
use pretty_assertions::assert_eq;

#[test]
fn local_docs_search_params_use_camel_case_and_nullable_optionals() {
    let value = serde_json::to_value(HcodeDocsLocalSearchParams {
        query: "Ability".to_owned(),
        source_ids: Some(vec!["sdk".to_owned()]),
        project_context: None,
        limit: Some(5),
    })
    .expect("serialize params");
    assert_eq!(value["sourceIds"], serde_json::json!(["sdk"]));
    assert_eq!(value["projectContext"], serde_json::Value::Null);
    assert_eq!(value["limit"], 5);
}

#[test]
fn docs_unavailable_reason_uses_camel_case_wire_value() {
    assert_eq!(
        serde_json::to_value(HcodeDocsUnavailableReason::RemoteAccessUnsupported)
            .expect("serialize reason"),
        "remoteAccessUnsupported"
    );
}
