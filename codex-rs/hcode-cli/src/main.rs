use clap::Parser;

use codex_hcode_cli::HcodeCli;

fn main() -> anyhow::Result<()> {
    let output = codex_hcode_cli::run(HcodeCli::parse())?;
    print!("{output}");
    Ok(())
}
