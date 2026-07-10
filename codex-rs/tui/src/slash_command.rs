use std::borrow::Cow;

use strum::IntoEnumIterator;
use strum_macros::AsRefStr;
use strum_macros::EnumIter;
use strum_macros::EnumString;
use strum_macros::IntoStaticStr;

/// Commands that can be invoked by starting a message with a leading slash.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, Hash, EnumString, EnumIter, AsRefStr, IntoStaticStr,
)]
#[strum(serialize_all = "kebab-case")]
pub enum SlashCommand {
    // DO NOT ALPHA-SORT! Enum order is presentation order in the popup, so
    // more frequently used commands should be listed first.
    Model,
    Ide,
    Permissions,
    Keymap,
    Vim,
    #[strum(serialize = "setup-default-sandbox")]
    ElevateSandbox,
    #[strum(serialize = "sandbox-add-read-dir")]
    SandboxReadRoot,
    Experimental,
    #[strum(to_string = "approve")]
    AutoReview,
    Memories,
    Skills,
    Import,
    Hooks,
    Review,
    Rename,
    New,
    Archive,
    Delete,
    Resume,
    Fork,
    App,
    Init,
    Compact,
    Plan,
    Goal,
    Agent,
    Side,
    Btw,
    Copy,
    Raw,
    Diff,
    Mention,
    Status,
    Usage,
    DebugConfig,
    Title,
    Statusline,
    Theme,
    #[strum(to_string = "pets", serialize = "pet")]
    Pets,
    Mcp,
    Apps,
    Plugins,
    Logout,
    Quit,
    Exit,
    Feedback,
    Rollout,
    Ps,
    #[strum(to_string = "stop", serialize = "clean")]
    Stop,
    Clear,
    Personality,
    TestApproval,
    #[strum(serialize = "subagents")]
    MultiAgents,
    // Debugging commands.
    #[strum(serialize = "debug-m-drop")]
    MemoryDrop,
    #[strum(serialize = "debug-m-update")]
    MemoryUpdate,
}

impl SlashCommand {
    /// User-visible description shown in the popup.
    pub fn description(self) -> Cow<'static, str> {
        match self {
            SlashCommand::Feedback => Cow::Borrowed("send logs to maintainers"),
            SlashCommand::New => Cow::Borrowed("start a new chat during a conversation"),
            SlashCommand::Init => Cow::Owned(format!(
                "create an AGENTS.md file with instructions for {}",
                crate::branding::product_name()
            )),
            SlashCommand::Compact => {
                Cow::Borrowed("summarize conversation to prevent hitting the context limit")
            }
            SlashCommand::Review => Cow::Borrowed("review my current changes and find issues"),
            SlashCommand::Rename => Cow::Borrowed("rename the current thread"),
            SlashCommand::Resume => Cow::Borrowed("resume a saved chat"),
            SlashCommand::Archive => Cow::Borrowed("archive this session and exit"),
            SlashCommand::Delete => Cow::Borrowed("permanently delete this session and exit"),
            SlashCommand::Clear => Cow::Borrowed("clear the terminal and start a new chat"),
            SlashCommand::Fork => Cow::Borrowed("fork the current chat"),
            SlashCommand::App => Cow::Owned(format!(
                "continue this session in {} Desktop",
                crate::branding::product_name()
            )),
            SlashCommand::Quit | SlashCommand::Exit => {
                Cow::Owned(format!("exit {}", crate::branding::product_name()))
            }
            SlashCommand::Copy => Cow::Borrowed("copy last response as markdown"),
            SlashCommand::Raw => {
                Cow::Borrowed("toggle raw scrollback mode for copy-friendly terminal selection")
            }
            SlashCommand::Diff => Cow::Borrowed("show git diff (including untracked files)"),
            SlashCommand::Mention => Cow::Borrowed("mention a file"),
            SlashCommand::Skills => Cow::Owned(format!(
                "use skills to improve how {} performs specific tasks",
                crate::branding::product_name()
            )),
            SlashCommand::Import => {
                Cow::Borrowed("import setup, this project, and recent chats from Claude Code")
            }
            SlashCommand::Hooks => Cow::Borrowed("view and manage lifecycle hooks"),
            SlashCommand::Status => {
                Cow::Borrowed("show current session configuration and token usage")
            }
            SlashCommand::Usage => Cow::Borrowed("view account usage or use a usage limit reset"),
            SlashCommand::DebugConfig => {
                Cow::Borrowed("show config layers and requirement sources for debugging")
            }
            SlashCommand::Title => {
                Cow::Borrowed("configure which items appear in the terminal title")
            }
            SlashCommand::Statusline => {
                Cow::Borrowed("configure which items appear in the status line")
            }
            SlashCommand::Theme => Cow::Borrowed("choose a syntax highlighting theme"),
            SlashCommand::Pets => Cow::Borrowed("choose or hide the terminal pet"),
            SlashCommand::Ps => Cow::Borrowed("list background terminals"),
            SlashCommand::Stop => Cow::Borrowed("stop all background terminals"),
            SlashCommand::MemoryDrop => Cow::Borrowed("DO NOT USE"),
            SlashCommand::MemoryUpdate => Cow::Borrowed("DO NOT USE"),
            SlashCommand::Model => Cow::Borrowed("choose what model and reasoning effort to use"),
            SlashCommand::Ide => Cow::Borrowed(
                "include current selection, open files, and other context from your IDE",
            ),
            SlashCommand::Personality => Cow::Owned(format!(
                "choose a communication style for {}",
                crate::branding::product_name()
            )),
            SlashCommand::Plan => Cow::Borrowed("switch to Plan mode"),
            SlashCommand::Goal => Cow::Borrowed("set or view the goal for a long-running task"),
            SlashCommand::Agent | SlashCommand::MultiAgents => {
                Cow::Borrowed("switch the active agent thread")
            }
            SlashCommand::Side | SlashCommand::Btw => {
                Cow::Borrowed("start a side conversation in an ephemeral fork")
            }
            SlashCommand::Permissions => Cow::Owned(format!(
                "choose what {} is allowed to do",
                crate::branding::product_name()
            )),
            SlashCommand::Keymap => Cow::Borrowed("remap TUI shortcuts"),
            SlashCommand::Vim => Cow::Borrowed("toggle Vim mode for the composer"),
            SlashCommand::ElevateSandbox => Cow::Borrowed("set up elevated agent sandbox"),
            SlashCommand::SandboxReadRoot => {
                Cow::Borrowed("let sandbox read a directory: /sandbox-add-read-dir <absolute_path>")
            }
            SlashCommand::Experimental => Cow::Borrowed("toggle experimental features"),
            SlashCommand::AutoReview => {
                Cow::Borrowed("approve one retry of a recent auto-review denial")
            }
            SlashCommand::Memories => Cow::Borrowed("configure memory use and generation"),
            SlashCommand::Mcp => {
                Cow::Borrowed("list configured MCP tools; use /mcp verbose for details")
            }
            SlashCommand::Apps => Cow::Borrowed("manage apps"),
            SlashCommand::Plugins => Cow::Borrowed("browse plugins"),
            SlashCommand::Logout => {
                Cow::Owned(format!("log out of {}", crate::branding::product_name()))
            }
            SlashCommand::Rollout => Cow::Borrowed("print the rollout file path"),
            SlashCommand::TestApproval => Cow::Borrowed("test approval request"),
        }
    }

    /// Command string without the leading '/'. Provided for compatibility with
    /// existing code that expects a method named `command()`.
    pub fn command(self) -> &'static str {
        self.into()
    }

    /// Whether this command supports inline args (for example `/review ...`).
    pub fn supports_inline_args(self) -> bool {
        matches!(
            self,
            SlashCommand::Review
                | SlashCommand::Rename
                | SlashCommand::Plan
                | SlashCommand::Goal
                | SlashCommand::Ide
                | SlashCommand::Keymap
                | SlashCommand::Model
                | SlashCommand::Mcp
                | SlashCommand::Raw
                | SlashCommand::Usage
                | SlashCommand::Pets
                | SlashCommand::Side
                | SlashCommand::Btw
                | SlashCommand::Resume
                | SlashCommand::SandboxReadRoot
        )
    }

    /// Whether this command remains available inside an active side conversation.
    pub fn available_in_side_conversation(self) -> bool {
        matches!(
            self,
            SlashCommand::Copy
                | SlashCommand::Raw
                | SlashCommand::Diff
                | SlashCommand::Mention
                | SlashCommand::Status
                | SlashCommand::Usage
                | SlashCommand::Ide
        )
    }

    /// Whether this command can be run while a task is in progress.
    pub fn available_during_task(self) -> bool {
        match self {
            SlashCommand::New
            | SlashCommand::Archive
            | SlashCommand::Delete
            | SlashCommand::Fork
            | SlashCommand::Init
            | SlashCommand::Compact
            | SlashCommand::Keymap
            | SlashCommand::Vim
            | SlashCommand::ElevateSandbox
            | SlashCommand::SandboxReadRoot
            | SlashCommand::Experimental
            | SlashCommand::Memories
            | SlashCommand::Import
            | SlashCommand::Review
            | SlashCommand::Plan
            | SlashCommand::Clear
            | SlashCommand::Logout
            | SlashCommand::MemoryDrop
            | SlashCommand::MemoryUpdate => false,
            SlashCommand::Diff
            | SlashCommand::Resume
            | SlashCommand::Model
            | SlashCommand::Personality
            | SlashCommand::Permissions
            | SlashCommand::Copy
            | SlashCommand::Raw
            | SlashCommand::Rename
            | SlashCommand::Mention
            | SlashCommand::Skills
            | SlashCommand::Hooks
            | SlashCommand::Status
            | SlashCommand::Usage
            | SlashCommand::DebugConfig
            | SlashCommand::Ps
            | SlashCommand::Stop
            | SlashCommand::App
            | SlashCommand::Goal
            | SlashCommand::Mcp
            | SlashCommand::Apps
            | SlashCommand::Plugins
            | SlashCommand::Title
            | SlashCommand::Statusline
            | SlashCommand::AutoReview
            | SlashCommand::Feedback
            | SlashCommand::Ide
            | SlashCommand::Quit
            | SlashCommand::Exit
            | SlashCommand::Side
            | SlashCommand::Btw => true,
            SlashCommand::Rollout => true,
            SlashCommand::TestApproval => true,
            SlashCommand::Agent | SlashCommand::MultiAgents => true,
            SlashCommand::Theme | SlashCommand::Pets => false,
        }
    }

    fn is_visible(self) -> bool {
        match self {
            SlashCommand::SandboxReadRoot => cfg!(target_os = "windows"),
            SlashCommand::Copy => !cfg!(target_os = "android"),
            SlashCommand::App => cfg!(any(target_os = "macos", target_os = "windows")),
            SlashCommand::Rollout | SlashCommand::TestApproval => cfg!(debug_assertions),
            _ => true,
        }
    }
}

/// Return all built-in commands in a Vec paired with their command string.
pub fn built_in_slash_commands() -> Vec<(&'static str, SlashCommand)> {
    SlashCommand::iter()
        .filter(|command| command.is_visible())
        .map(|c| (c.command(), c))
        .collect()
}

#[cfg(test)]
mod tests {
    use pretty_assertions::assert_eq;
    use std::str::FromStr;

    use super::SlashCommand;

    #[test]
    fn stop_command_is_canonical_name() {
        assert_eq!(SlashCommand::Stop.command(), "stop");
    }

    #[test]
    fn clean_alias_parses_to_stop_command() {
        assert_eq!(SlashCommand::from_str("clean"), Ok(SlashCommand::Stop));
    }

    #[test]
    fn pet_alias_parses_to_pets_command() {
        assert_eq!(SlashCommand::Pets.command(), "pets");
        assert_eq!(SlashCommand::from_str("pet"), Ok(SlashCommand::Pets));
    }

    #[test]
    fn certain_commands_are_available_during_task() {
        assert!(SlashCommand::Goal.available_during_task());
        assert!(SlashCommand::Ide.available_during_task());
        assert!(SlashCommand::Title.available_during_task());
        assert!(SlashCommand::Statusline.available_during_task());
        assert!(SlashCommand::Raw.available_during_task());
        assert!(SlashCommand::Raw.available_in_side_conversation());
        assert!(SlashCommand::Raw.supports_inline_args());
        assert!(SlashCommand::App.available_during_task());
    }

    #[test]
    fn auto_review_command_is_approve() {
        assert_eq!(SlashCommand::AutoReview.command(), "approve");
        assert_eq!(
            SlashCommand::from_str("approve"),
            Ok(SlashCommand::AutoReview)
        );
    }
}
