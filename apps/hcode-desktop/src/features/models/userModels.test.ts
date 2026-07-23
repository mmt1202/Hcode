import { describe, expect, it } from "vitest";
import {
  normalizeUserModels,
  removeUserModel,
  upsertUserModel,
  type UserModelDefinition,
} from "./userModels";

const model = (overrides: Partial<UserModelDefinition> = {}): UserModelDefinition => ({
  id: "user:company-model-v1",
  model: "company-model-v1",
  displayName: "Company Model",
  description: "Internal compatible model",
  ...overrides,
});

describe("user model registry", () => {
  it("normalizes and drops invalid or duplicate models", () => {
    expect(normalizeUserModels([
      model(),
      model({ id: "duplicate-id" }),
      { id: "", model: "", displayName: "Broken", description: "" },
      model({ id: "user:second", model: "second", displayName: "", description: "" }),
    ])).toEqual([
      model(),
      {
        id: "user:second",
        model: "second",
        displayName: "second",
        description: "用户添加的兼容模型",
      },
    ]);
  });

  it("upserts by model identifier", () => {
    expect(upsertUserModel([model()], model({ id: "user:renamed", displayName: "Renamed" })))
      .toEqual([model({ id: "user:renamed", displayName: "Renamed" })]);
  });

  it("removes a model without changing the others", () => {
    const second = model({ id: "user:second", model: "second" });
    expect(removeUserModel([model(), second], model().id)).toEqual([second]);
  });
});
