import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    const metadata = statSync(path);
    if (metadata.isDirectory()) return walk(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

describe("desktop select usage", () => {
  it("does not use browser-native select elements", () => {
    const sourceRoot = fileURLToPath(new URL("../../", import.meta.url));
    const violations = walk(sourceRoot).flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return /<select(?:\s|>)/i.test(source) ? [relative(sourceRoot, path)] : [];
    });

    expect(violations, `Use HCodeSelect, SegmentedControl, or ChoiceCards instead: ${violations.join(", ")}`).toEqual([]);
  });
});
