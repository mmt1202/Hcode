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

    // Resolve the active Provider before either the CLI child process or the
    // in-process app-server is created. Normal utilities remain usable for
    // repairing configuration even when no credential exists yet.
    credential_bootstrap::apply_active_provider_credential(
        !utility_invocation || app_server_invocation,
    )?;

    if !utility_invocation {
        let status = codex_hcode_cli::run_hcode_client(&args)?;
        std::process::exit(status.code().unwrap_or(1));
    }

    let output = codex_hcode_cli::run(HcodeCli::parse())?;
    print!("{output}");
    Ok(())
}
