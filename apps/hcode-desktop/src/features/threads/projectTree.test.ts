import { describe, expect, it } from "vitest";
import type { Thread } from "../../generated/app-server/v2/Thread";
import { groupThreadsByProject } from "./projectTree";

function thread(overrides: Partial<Thread> & Pick<Thread, "id" | "cwd">): Thread {
  return {
    agentNickname: null,
    agentRole: null,
    cliVersion: "0.0.0-test",
    createdAt: 1,
    ephemeral: false,
    forkedFromId: null,
    gitInfo: null,
    modelProvider: "openai",
    name: null,
    parentThreadId: null,
    path: null,
    preview: "",
    recencyAt: null,
    sessionId: overrides.id,
    source: "appServer",
    status: { type: "notLoaded" },
    threadSource: null,
    turns: [],
    updatedAt: 1,
    ...overrides,
  };
}

describe("groupThreadsByProject", () => {
  it("normalizes Windows separators and sorts sessions by recency", () => {
    const result = groupThreadsByProject([
      thread({ cwd: "D:/Hcode", id: "new", preview: "新的会话", updatedAt: 8 }),
      thread({ cwd: "D:\\Hcode", id: "old", name: "旧会话", preview: "", updatedAt: 2 }),
    ], ["D:\\Hcode"]);

    expect(result.map((project) => ({
      cwd: project.cwd,
      name: project.name,
      sessions: project.sessions.map(({ id, title, updatedAt }) => ({ id, title, updatedAt })),
    }))).toEqual([{
      cwd: "D:\\Hcode",
      name: "Hcode",
      sessions: [
        { id: "new", title: "新的会话", updatedAt: 8 },
        { id: "old", title: "旧会话", updatedAt: 2 },
      ],
    }]);
  });

  it("keeps Unix projects distinct and includes newly created empty sessions", () => {
    const result = groupThreadsByProject([
      thread({ cwd: "/Users/me/HCode", id: "materialized", preview: "实现功能", updatedAt: 4 }),
      thread({ cwd: "/Users/me/HCode", id: "draft", preview: "", updatedAt: 9 }),
    ], ["/Users/me/HCode", "/workspace/HCode"]);

    expect(result.map((project) => ({
      cwd: project.cwd,
      sessions: project.sessions.map(({ id, title }) => ({ id, title })),
    }))).toEqual([
      {
        cwd: "/Users/me/HCode",
        sessions: [
          { id: "draft", title: "新对话" },
          { id: "materialized", title: "实现功能" },
        ],
      },
      { cwd: "/workspace/HCode", sessions: [] },
    ]);
  });
});
