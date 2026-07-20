use std::collections::BTreeSet;
use std::fs;
use std::io;
use std::path::Path;
use std::path::PathBuf;

const MAX_ARKTS_FILES: usize = 5_000;
const IGNORED_DIRECTORIES: &[&str] = &[
    ".git",
    ".hvigor",
    "build",
    "node_modules",
    "oh_modules",
    "out",
    "target",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct DecoratedFieldType {
    pub(super) field: String,
    pub(super) field_type: String,
    pub(super) declaration: String,
    pub(super) line: usize,
}

pub(super) fn decorated_fields(source: &str, decorator: &str) -> Vec<String> {
    source
        .lines()
        .filter(|line| line.contains(decorator))
        .filter_map(|line| {
            let tail = decorator_declaration_tail(line.split_once(decorator)?.1);
            tail.split(|character: char| !character.is_ascii_alphanumeric() && character != '_')
                .find(|token| {
                    !token.is_empty()
                        && !matches!(*token, "private" | "protected" | "public" | "readonly")
                })
                .map(str::to_owned)
        })
        .collect()
}

pub(super) fn decorated_field_types(source: &str, decorator: &str) -> Vec<DecoratedFieldType> {
    source
        .lines()
        .enumerate()
        .filter_map(|(line_index, line)| {
            let declaration = line.trim();
            let tail = decorator_declaration_tail(declaration.split_once(decorator)?.1);
            let (field_part, type_part) = tail.split_once(':')?;
            let field = field_part
                .split_whitespace()
                .filter(|token| !matches!(*token, "private" | "protected" | "public" | "readonly"))
                .next_back()?
                .trim_matches(|character: char| {
                    !character.is_ascii_alphanumeric() && character != '_'
                });
            let field_type = type_part
                .trim_start()
                .split(|character: char| {
                    character.is_whitespace()
                        || matches!(
                            character,
                            '<' | '>' | '[' | ']' | '=' | ';' | ',' | '?' | '|'
                        )
                })
                .find(|token| !token.is_empty())?;
            if field.is_empty() || field_type.is_empty() {
                return None;
            }
            Some(DecoratedFieldType {
                field: field.to_owned(),
                field_type: field_type.to_owned(),
                declaration: declaration.to_owned(),
                line: line_index + 1,
            })
        })
        .collect()
}

fn decorator_declaration_tail(value: &str) -> &str {
    let value = value.trim_start();
    if !value.starts_with('(') {
        return value;
    }

    let mut depth = 0usize;
    for (index, character) in value.char_indices() {
        match character {
            '(' => depth += 1,
            ')' => {
                depth = depth.saturating_sub(1);
                if depth == 0 {
                    return value[index + character.len_utf8()..].trim_start();
                }
            }
            _ => {}
        }
    }
    value
}

pub(super) fn class_names(source: &str) -> BTreeSet<String> {
    let tokens = source
        .split(|character: char| !character.is_ascii_alphanumeric() && character != '_')
        .filter(|token| !token.is_empty())
        .collect::<Vec<_>>();
    tokens
        .windows(2)
        .filter_map(|tokens| (tokens[0] == "class").then(|| tokens[1].to_owned()))
        .collect()
}

pub(super) fn decorated_class_names(source: &str, decorators: &[&str]) -> BTreeSet<String> {
    let mut names = BTreeSet::new();
    for decorator in decorators {
        for (index, matched) in source.match_indices(decorator) {
            let nearby = &source[index + matched.len()..];
            let nearby = nearby.lines().take(3).collect::<Vec<_>>().join("\n");
            let tokens = nearby
                .split(|character: char| !character.is_ascii_alphanumeric() && character != '_')
                .filter(|token| !token.is_empty())
                .collect::<Vec<_>>();
            if let Some(class_index) = tokens.iter().position(|token| *token == "class")
                && let Some(name) = tokens.get(class_index + 1)
            {
                names.insert((*name).to_owned());
            }
        }
    }
    names
}

pub(super) fn mutates_field(line: &str, field: &str) -> bool {
    if line.contains(&format!("++this.{field}")) || line.contains(&format!("--this.{field}")) {
        return true;
    }

    let marker = format!("this.{field}");
    let mut remainder = line;
    while let Some(index) = remainder.find(&marker) {
        let tail = remainder[index + marker.len()..].trim_start();
        if tail.starts_with("++")
            || tail.starts_with("--")
            || ["+=", "-=", "*=", "/=", "%=", "??=", "&&=", "||="]
                .iter()
                .any(|operator| tail.starts_with(operator))
            || tail.starts_with('=') && !tail.starts_with("==") && !tail.starts_with("=>")
            || [
                ".push(",
                ".pop(",
                ".shift(",
                ".unshift(",
                ".splice(",
                ".sort(",
                ".reverse(",
            ]
            .iter()
            .any(|method| tail.starts_with(method))
            || tail.starts_with('.') && contains_assignment(tail)
        {
            return true;
        }
        let next_character = tail
            .char_indices()
            .nth(1)
            .map_or(tail.len(), |(index, _)| index);
        remainder = &tail[next_character..];
    }
    false
}

fn contains_assignment(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.iter().enumerate().any(|(index, byte)| {
        if *byte != b'=' {
            return false;
        }
        let previous = index
            .checked_sub(1)
            .and_then(|index| bytes.get(index))
            .copied();
        let next = bytes.get(index + 1).copied();
        !matches!(previous, Some(b'=' | b'!' | b'<' | b'>')) && !matches!(next, Some(b'=' | b'>'))
    })
}

pub(super) fn strip_comments_preserving_lines(source: &str) -> String {
    let mut output = String::with_capacity(source.len());
    let mut characters = source.chars().peekable();
    let mut quote = None;
    let mut escaped = false;
    let mut block_comment = false;

    while let Some(character) = characters.next() {
        if block_comment {
            if character == '*' && characters.peek() == Some(&'/') {
                output.push_str("  ");
                characters.next();
                block_comment = false;
            } else if character == '\n' {
                output.push('\n');
            } else {
                output.push(' ');
            }
            continue;
        }

        if let Some(delimiter) = quote {
            output.push(character);
            if escaped {
                escaped = false;
            } else if character == '\\' {
                escaped = true;
            } else if character == delimiter {
                quote = None;
            }
            continue;
        }

        if matches!(character, '\'' | '"' | '`') {
            quote = Some(character);
            output.push(character);
        } else if character == '/' && characters.peek() == Some(&'/') {
            output.push_str("  ");
            characters.next();
            for comment_character in characters.by_ref() {
                if comment_character == '\n' {
                    output.push('\n');
                    break;
                }
                output.push(' ');
            }
        } else if character == '/' && characters.peek() == Some(&'*') {
            output.push_str("  ");
            characters.next();
            block_comment = true;
        } else {
            output.push(character);
        }
    }

    output
}

pub(super) fn collect_arkts_files(root: &Path, files: &mut Vec<PathBuf>) -> io::Result<()> {
    if files.len() >= MAX_ARKTS_FILES {
        return Ok(());
    }
    if root.is_file() {
        if is_arkts_file(root) {
            files.push(root.to_path_buf());
        }
        return Ok(());
    }
    if !root.is_dir() {
        return Ok(());
    }

    let mut entries = fs::read_dir(root)?.collect::<Result<Vec<_>, _>>()?;
    entries.sort_by_key(fs::DirEntry::path);
    for entry in entries {
        if files.len() >= MAX_ARKTS_FILES {
            break;
        }
        let path = entry.path();
        let file_type = entry.file_type()?;
        if file_type.is_symlink() {
            continue;
        }
        if file_type.is_dir() {
            let ignored = path
                .file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| IGNORED_DIRECTORIES.contains(&name));
            if !ignored {
                collect_arkts_files(&path, files)?;
            }
        } else if file_type.is_file() && is_arkts_file(&path) {
            files.push(path);
        }
    }
    Ok(())
}

fn is_arkts_file(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("ets"))
}
