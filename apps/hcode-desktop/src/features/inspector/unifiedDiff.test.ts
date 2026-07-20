import { describe, expect, it } from "vitest";

import { parseUnifiedDiff } from "./unifiedDiff";

describe("parseUnifiedDiff", () => {
  it("parses multiple files, hunks, and line numbers", () => {
    const result = parseUnifiedDiff(`diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,2 +1,3 @@
 const a = 1;
-const b = 2;
+const b = 3;
+export { b };
diff --git a/src/old.ts b/src/new.ts
similarity index 100%
rename from src/old.ts
rename to src/new.ts`);

    expect(result.summary).toEqual({ additions: 2, deletions: 1, files: 2 });
    expect(result.files[0]).toMatchObject({
      additions: 2,
      deletions: 1,
      newPath: "src/a.ts",
      oldPath: "src/a.ts",
      status: "modified",
    });
    expect(result.files[0]?.hunks[0]?.lines.map((line) => [line.kind, line.oldLine, line.newLine])).toEqual([
      ["context", 1, 1],
      ["remove", 2, null],
      ["add", null, 2],
      ["add", null, 3],
    ]);
    expect(result.files[1]).toMatchObject({ newPath: "src/new.ts", oldPath: "src/old.ts", status: "renamed" });
  });

  it("marks binary files and bounds parsed source lines", () => {
    const input = [
      "diff --git a/icon.png b/icon.png",
      "Binary files a/icon.png and b/icon.png differ",
      "diff --git a/large.txt b/large.txt",
      "--- a/large.txt",
      "+++ b/large.txt",
      "@@ -1,1 +1,4 @@",
      "-old",
      "+one",
      "+two",
      "+three",
      "+four",
    ].join("\n");

    const result = parseUnifiedDiff(input, { maxLines: 8 });

    expect(result.files[0]).toMatchObject({ isBinary: true, status: "binary" });
    expect(result.truncated).toBe(true);
    expect(result.parsedLineCount).toBe(8);
  });

  it("returns an empty bounded model for empty input", () => {
    expect(parseUnifiedDiff(" ")).toEqual({
      files: [],
      parsedLineCount: 0,
      summary: { additions: 0, deletions: 0, files: 0 },
      truncated: false,
    });
  });
});
