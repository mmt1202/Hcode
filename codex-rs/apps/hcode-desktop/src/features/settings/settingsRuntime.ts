const SECRET_ASSIGNMENT = /^(\s*(?:[A-Za-z0-9_.-]*?(?:api[_-]?key|secret|token|password|credential)[A-Za-z0-9_.-]*)\s*=\s*)(.*)$/i;

export function redactConfigSecrets(configToml: string): string {
  return configToml
    .split('\n')
    .map((line) => {
      const match = line.match(SECRET_ASSIGNMENT);
      return match ? `${match[1]}"<已隐藏>"` : line;
    })
    .join('\n');
}

export function containsRedactedConfigValue(configToml: string): boolean {
  return configToml.includes('<已隐藏>');
}

export function formatRuntimeError(_error: unknown): string {
  return '运行时请求失败，请检查 app-server 连接后重试。';
}

export function formatValidationIssues(
  issues: Array<{ field: string; message: string }>,
): string[] {
  return issues.map((issue) => `${issue.field}：${issue.message}`);
}
