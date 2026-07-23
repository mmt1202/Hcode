import { describe, expect, it } from "vitest";
import {
  normalizeUserModels,
  parseReasoningEfforts,
  removeUserModel,
  upsertUserModel,
  type UserModelDefinition,
} from "./userModels";

const model = (overrides: Partial<UserModelDefinition> = {}): UserModelDefinition => ({
  id: "user:company-model-v1",
  model: "company-model-v1",
  displayName: "Company Model",
  description: "Internal compatible model",
  reasoningEfforts: ["low", "medium", "high"],
  ...overrides,
});

describe("user model registry", () => {
  it("normalizes and drops invalid or duplicate models", () => {
    expect(normalizeUserModels([
      model(),
      model({ id: "duplicate-id" }),
      { id: "", model: "", displayName: "Broken", description: "" },
      model({ id: "user:second", model: "second", displayName: "", description: "", reasoningEfforts: [] }),
    ])).toEqual([
      model(),
      {
        id: "user:second",
        model: "second",
        displayName: "second",
        description: "用户添加的兼容模型",
        reasoningEfforts: ["low", "medium", "high"],
      },
    ]);
  });

  it("parses arbitrary provider reasoning levels", () => {
    expect(parseReasoningEfforts("minimal, low medium，high, xhigh, high"))
      .toEqual(["minimal", "low", "medium", "high", "xhigh"]);
  });

  it("upserts by model identifier", () => {
    expect(upsertUserModel([model()], model({ id: "user:renamed", displayName: "Renamed", reasoningEfforts: ["minimal", "high"] })))
      .toEqual([model({ id: "user:renamed", displayName: "Renamed", reasoningEfforts: ["minimal", "high"] })]);
  });

  it("removes a model without changing the others", () => {
    const second = model({ id: "user:second", model: "second" });
    expect(removeUserModel([model(), second], model().id)).toEqual([second]);
  });
});
