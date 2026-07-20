import { describe, expect, it } from "vitest";

import { findPreviewCandidates } from "./previewCandidates";

describe("findPreviewCandidates", () => {
  it("extracts only real local web URLs from command output", () => {
    expect(findPreviewCandidates("Local: http://localhost:1420/\nNetwork: http://192.168.1.8:1420\nDocs https://example.com"))
      .toEqual([
        { label: "localhost:1420", url: "http://localhost:1420/" },
        { label: "192.168.1.8:1420", url: "http://192.168.1.8:1420/" },
      ]);
  });

  it("deduplicates and bounds preview entries", () => {
    const output = Array.from({ length: 10 }, (_, index) => `http://127.0.0.1:${3000 + index}`).join(" ");
    expect(findPreviewCandidates(`${output} http://127.0.0.1:3000`)).toHaveLength(5);
  });
});
