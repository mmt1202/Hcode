import { beforeEach, describe, expect, it } from "vitest";
import {
  isWorkspaceHidden,
  projectDisplayName,
  readRecentWorkspace,
  readRecentWorkspaces,
  removeRecentWorkspace,
  restoreWorkspaceToSidebar,
  storeProjectDisplayName,
  storeRecentWorkspace,
} from "./recentWorkspaces";

beforeEach(() => window.localStorage.clear());

describe("recent workspace sidebar state", () => {
  it("keeps the newest workspace first without duplicates", () => {
    storeRecentWorkspace("D:\\Work\\Alpha");
    storeRecentWorkspace("D:\\Work\\Beta");
    storeRecentWorkspace("d:/work/alpha/");
    expect(readRecentWorkspaces()).toEqual(["d:/work/alpha/", "D:\\Work\\Beta"]);
    expect(readRecentWorkspace()).toBe("d:/work/alpha/");
  });

  it("stores a local display alias without changing the folder path", () => {
    const cwd = "D:\\Work\\NewsSolutionDemo";
    expect(projectDisplayName(cwd)).toBe("NewsSolutionDemo");
    storeProjectDisplayName(cwd, "新闻后台");
    expect(projectDisplayName(cwd)).toBe("新闻后台");
    storeProjectDisplayName(cwd, "NewsSolutionDemo");
    expect(projectDisplayName(cwd)).toBe("NewsSolutionDemo");
  });

  it("removes a project from the sidebar and restores it when reopened", () => {
    const cwd = "D:\\Work\\ReaderKitDemo";
    storeRecentWorkspace(cwd);
    removeRecentWorkspace(cwd);
    expect(isWorkspaceHidden(cwd)).toBe(true);
    expect(readRecentWorkspaces()).toEqual([]);
    expect(readRecentWorkspace()).toBeNull();

    restoreWorkspaceToSidebar(cwd);
    storeRecentWorkspace(cwd);
    expect(isWorkspaceHidden(cwd)).toBe(false);
    expect(readRecentWorkspaces()).toEqual([cwd]);
  });
});
