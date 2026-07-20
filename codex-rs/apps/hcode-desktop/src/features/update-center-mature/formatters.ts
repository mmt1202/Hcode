export function formatBytes(value?: number): string | undefined {
  if (value === undefined || !Number.isFinite(value) || value < 0) return undefined;
  if (value < 1024) return `${Math.round(value)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let amount = value / 1024;
  let unit = units[0];
  for (let index = 1; index < units.length && amount >= 1024; index += 1) {
    amount /= 1024;
    unit = units[index];
  }
  return `${amount >= 100 ? amount.toFixed(0) : amount.toFixed(1)} ${unit}`;
}

export function formatSpeed(value?: number): string | undefined {
  const bytes = formatBytes(value);
  return bytes ? `${bytes}/s` : undefined;
}

export function formatEta(value?: number): string | undefined {
  if (value === undefined || !Number.isFinite(value) || value < 0) return undefined;
  if (value < 60) return `约 ${Math.ceil(value)} 秒`;
  if (value < 3600) return `约 ${Math.ceil(value / 60)} 分钟`;
  return `约 ${Math.ceil(value / 3600)} 小时`;
}

export function formatTimestamp(value?: number): string | undefined {
  if (value === undefined) return undefined;
  const date = new Date(value * 1000);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

