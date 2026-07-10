const HCODE_BRANDED_ENV: &str = "HCODE_BRANDED";

pub(crate) fn is_hcode_branded() -> bool {
    std::env::var_os(HCODE_BRANDED_ENV)
        .as_deref()
        .is_some_and(|value| value == "1")
}

pub(crate) fn product_name() -> &'static str {
    if is_hcode_branded() { "HCode" } else { "Codex" }
}

pub(crate) fn agent_name() -> &'static str {
    if is_hcode_branded() { "HCode" } else { "codex" }
}

pub(crate) fn cli_name() -> &'static str {
    if is_hcode_branded() { "hcode" } else { "codex" }
}

pub(crate) fn config_home_path() -> &'static str {
    if is_hcode_branded() {
        "~/.hcode"
    } else {
        "~/.codex"
    }
}
