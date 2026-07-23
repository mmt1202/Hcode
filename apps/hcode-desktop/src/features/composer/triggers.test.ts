import { describe, expect, it } from "vitest";
import { findComposerTrigger } from "./triggers";

describe("findComposerTrigger", () => {
  it.each([
    { cursor: 8, query: "analyze", trigger: "/", value: "/analyze" },
    { cursor: 8, query: "docs", trigger: "@", value: "先看 @docs api" },
    { cursor: 18, query: "hcode-arkts", trigger: "$", value: "修复这里 $hcode-arkts" },
    { cursor: 11, query: "build", trigger: "/", value: "文字中间 /build 后面" },
    { cursor: 5, query: "", trigger: "/", value: "先做/" },
    { cursor: 7, query: "fil", trigger: "@", value: "先做@fil" },
    { cursor: 9, query: "skill", trigger: "$", value: "修复-$skill" },
    { cursor: 9, query: "登录问题", trigger: "#", value: "参考#登录问题继续" },
  ])("detects $trigger in '$value'", ({ value, cursor, trigger, query }) => {
    expect(findComposerTrigger(value, cursor)).toMatchObject({ trigger, query });
  });

  it("returns null when the cursor is outside an active trigger token", () => {
    expect(findComposerTrigger("普通输入 /analyze", 2)).toBeNull();
  });

  it("returns null when the latest trigger token already contains whitespace", () => {
    expect(findComposerTrigger("普通输入 /analyze 后续", 14)).toBeNull();
  });
});
