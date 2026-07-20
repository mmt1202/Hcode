export type DiffFileStatus = "added" | "binary" | "deleted" | "modified" | "renamed";

export interface UnifiedDiffLine {
  content: string;
  kind: "add" | "context" | "meta" | "remove";
  newLine: number | null;
  oldLine: number | null;
}

export interface UnifiedDiffHunk {
  header: string;
  lines: UnifiedDiffLine[];
  newStart: number;
  oldStart: number;
}

export interface UnifiedDiffFile {
  additions: number;
  deletions: number;
  hunks: UnifiedDiffHunk[];
  isBinary: boolean;
  newPath: string;
  oldPath: string;
  status: DiffFileStatus;
}

export interface UnifiedDiffModel {
  files: UnifiedDiffFile[];
  parsedLineCount: number;
  summary: { additions: number; deletions: number; files: number };
  truncated: boolean;
}

const DEFAULT_MAX_LINES = 4_000;

function stripPrefix(path: string) {
  const normalized = path.replace(/^"|"$/g, "");
  return normalized === "/dev/null" ? normalized : normalized.replace(/^[ab]\//, "");
}

function createFile(oldPath: string, newPath: string): UnifiedDiffFile {
  return {
    additions: 0,
    deletions: 0,
    hunks: [],
    isBinary: false,
    newPath,
    oldPath,
    status: "modified",
  };
}

function parseDiffPaths(line: string) {
  const match = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
  return match ? [stripPrefix(match[1]), stripPrefix(match[2])] as const : null;
}

export function parseUnifiedDiff(source: string, options: { maxLines?: number } = {}): UnifiedDiffModel {
  if (!source.trim()) {
    return {
      files: [],
      parsedLineCount: 0,
      summary: { additions: 0, deletions: 0, files: 0 },
      truncated: false,
    };
  }

  const sourceLines = source.replace(/\r\n/g, "\n").split("\n");
  const maxLines = Math.max(1, options.maxLines ?? DEFAULT_MAX_LINES);
  const lines = sourceLines.slice(0, maxLines);
  const files: UnifiedDiffFile[] = [];
  let currentFile: UnifiedDiffFile | null = null;
  let currentHunk: UnifiedDiffHunk | null = null;
  let oldLine = 0;
  let newLine = 0;

  for (const line of lines) {
    const paths = parseDiffPaths(line);
    if (paths) {
      currentFile = createFile(paths[0], paths[1]);
      files.push(currentFile);
      currentHunk = null;
      continue;
    }
    if (!currentFile) continue;

    if (line.startsWith("rename from ")) {
      currentFile.oldPath = line.slice("rename from ".length);
      currentFile.status = "renamed";
      continue;
    }
    if (line.startsWith("rename to ")) {
      currentFile.newPath = line.slice("rename to ".length);
      currentFile.status = "renamed";
      continue;
    }
    if (line.startsWith("Binary files ") || line.startsWith("GIT binary patch")) {
      currentFile.isBinary = true;
      currentFile.status = "binary";
      continue;
    }
    if (line.startsWith("--- ")) {
      currentFile.oldPath = stripPrefix(line.slice(4));
      if (currentFile.oldPath === "/dev/null") currentFile.status = "added";
      continue;
    }
    if (line.startsWith("+++ ")) {
      currentFile.newPath = stripPrefix(line.slice(4));
      if (currentFile.newPath === "/dev/null") currentFile.status = "deleted";
      continue;
    }

    const hunkMatch = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(line);
    if (hunkMatch) {
      oldLine = Number(hunkMatch[1]);
      newLine = Number(hunkMatch[2]);
      currentHunk = {
        header: line,
        lines: [],
        newStart: newLine,
        oldStart: oldLine,
      };
      currentFile.hunks.push(currentHunk);
      continue;
    }
    if (!currentHunk) continue;

    if (line.startsWith("+")) {
      currentHunk.lines.push({ content: line.slice(1), kind: "add", newLine, oldLine: null });
      currentFile.additions += 1;
      newLine += 1;
    } else if (line.startsWith("-")) {
      currentHunk.lines.push({ content: line.slice(1), kind: "remove", newLine: null, oldLine });
      currentFile.deletions += 1;
      oldLine += 1;
    } else if (line.startsWith("\\")) {
      currentHunk.lines.push({ content: line, kind: "meta", newLine: null, oldLine: null });
    } else {
      currentHunk.lines.push({ content: line.startsWith(" ") ? line.slice(1) : line, kind: "context", newLine, oldLine });
      oldLine += 1;
      newLine += 1;
    }
  }

  const additions = files.reduce((total, file) => total + file.additions, 0);
  const deletions = files.reduce((total, file) => total + file.deletions, 0);
  return {
    files,
    parsedLineCount: lines.length,
    summary: { additions, deletions, files: files.length },
    truncated: sourceLines.length > lines.length,
  };
}
