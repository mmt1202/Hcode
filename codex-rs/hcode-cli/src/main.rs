mod credential_bootstrap;

use clap::Parser;

use codex_hcode_cli::HcodeCli;

fn main() -> anyhow::Result<()> {
    let args = std::env::args_os().skip(1).collect::<Vec<_>>();
    let utility_invocation = codex_hcode_cli::is_hcode_utility_invocation(&args);
    let app_server_invocation = args
        .first()
        .and_then(|arg| arg.to_str())
        .is_some_and(|arg| arg == "app-server");

    // Only chat execution paths require a Provider credential. Repair and
    // diagnostics utilities must remain available even when Provider config is
    // incomplete or the key has not been saved yet.
    if !utility_invocation || app_server_invocation {
        credential_bootstrap::apply_active_provider_credential(true)?;
    }

    if !utility_invocation {
        let status = codex_hcode_cli::run_hcode_client(&args)?;
        std::process::exit(status.code().unwrap_or(1));
    }

    let output = codex_hcode_cli::run(HcodeCli::parse())?;
    print!("{output}");
    Ok(())
}
