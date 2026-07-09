use clap::Parser;

use codex_hcode_cli::HcodeCli;

fn main() -> anyhow::Result<()> {
    let args = std::env::args_os().skip(1).collect::<Vec<_>>();
    if !codex_hcode_cli::is_hcode_utility_invocation(&args) {
        let status = codex_hcode_cli::run_hcode_client(&args)?;
        std::process::exit(status.code().unwrap_or(1));
    }

    let output = codex_hcode_cli::run(HcodeCli::parse())?;
    print!("{output}");
    Ok(())
}
