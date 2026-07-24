import { describe, expect, it } from "vitest";
import type { SkillMetadata } from "../../../generated/app-server/v2/SkillMetadata";
import {
  isAbsoluteSkillRoot,
  isHcodeSkill,
  parseSkillRoots,
  skillDescription,
} from "./SkillsSettings";

const skill: SkillMetadata = {
  name: "hcode-harmony-review",
  description: "Fallback description",
  enabled: true,
  path: "D:/Hcode/skills/hcode/harmony-review/SKILL.md",
  scope: "system",
  interface: {
    displayName: "Harmony Review",
    shortDescription: "Review Harmony code",
  },
};

describe("Skills settings utilities", () => {
  it("deduplicates and trims extra roots", () => {
    expect(parseSkillRoots("D:/Skills\n D:/Skills , /home/user/skills ")).toEqual([
      "D:/Skills",
      "/home/user/skills",
    ]);
  });

  it("accepts Windows, UNC and Unix absolute paths", () => {
    expect(isAbsoluteSkillRoot("D:/Skills")).toBe(true);
    expect(isAbsoluteSkillRoot("C:\\Skills")).toBe(true);
    expect(isAbsoluteSkillRoot("\\\\server\\skills")).toBe(true);
    expect(isAbsoluteSkillRoot("/home/user/skills")).toBe(true);
    expect(isAbsoluteSkillRoot("relative/skills")).toBe(false);
  });

  it("prefers interface short descriptions", () => {
    expect(skillDescription(skill)).toBe("Review Harmony code");
  });

  it("recognizes HCode skills by name or path", () => {
    expect(isHcodeSkill(skill)).toBe(true);
    expect(isHcodeSkill({ ...skill, name: "other", path: "/tmp/skills/other/SKILL.md" })).toBe(false);
  });
});
