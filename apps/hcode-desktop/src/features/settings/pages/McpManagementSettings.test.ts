import { describe, expect, it } from "vitest";
import {
  configFromMcpDraft,
  mcpDraftValidationErrors,
  validMcpHttpUrl,
} from "./McpManagementSettings";

const stdioDraft = {
  name: "filesystem",
  transport: "stdio" as const,
  command: "npx",
  args: "-y\n@modelcontextprotocol/server-filesystem\nD:/Projects",
  url: "",
  bearerTokenEnvVar: "",
  enabled: true,
};

describe("MCP settings wizard", () => {
  it("accepts HTTPS and loopback HTTP only", () => {
    expect(validMcpHttpUrl("https://example.com/mcp")).toBe(true);
    expect(validMcpHttpUrl("http://127.0.0.1:43180/mcp")).toBe(true);
    expect(validMcpHttpUrl("http://localhost:43180/mcp")).toBe(true);
    expect(validMcpHttpUrl("http://example.com/mcp")).toBe(false);
    expect(validMcpHttpUrl("not-a-url")).toBe(false);
  });

  it("converts stdio arguments to a trimmed array", () => {
    expect(configFromMcpDraft(stdioDraft)).toEqual({
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-filesystem", "D:/Projects"],
    });
  });

  it("stores only the bearer token environment variable name", () => {
    expect(configFromMcpDraft({
      ...stdioDraft,
      transport: "http",
      command: "",
      args: "",
      url: "https://example.com/mcp",
      bearerTokenEnvVar: " GITHUB_TOKEN ",
    })).toEqual({
      url: "https://example.com/mcp",
      bearer_token_env_var: "GITHUB_TOKEN",
    });
  });

  it("validates names, duplicate servers and connection details", () => {
    expect(mcpDraftValidationErrors({ ...stdioDraft, name: "bad name" }, 0, [], null)).toContain("Server 名称只能包含字母、数字、点、下划线和横线");
    expect(mcpDraftValidationErrors(stdioDraft, 0, ["filesystem"], null)).toContain("同名 MCP Server 已存在");
    expect(mcpDraftValidationErrors({ ...stdioDraft, command: "" }, 1, [], null)).toContain("stdio Server 必须填写 command");
    expect(mcpDraftValidationErrors({ ...stdioDraft, transport: "http", url: "http://example.com/mcp" }, 1, [], null)).toContain("远程 MCP 必须使用 HTTPS，本机回环地址可使用 HTTP");
  });
});
