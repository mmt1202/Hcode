import type { AutomationMetadata, AutomationSchedule, BotPlatform, ChannelDraft } from './types';

const METADATA_PREFIX = '# hcode-desktop-automation: ';
const PLATFORMS: BotPlatform[] = ['qq', 'weChat', 'feishu'];

const emptyMetadata = (): AutomationMetadata => ({ schedules: [], sessions: [] });

function encodeUtf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function decodeUtf8(value: string): string {
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function readAutomationMetadata(configToml: string): AutomationMetadata {
  const line = configToml.split(/\r?\n/).find((candidate) => candidate.startsWith(METADATA_PREFIX));
  if (!line) return emptyMetadata();
  try {
    const parsed = JSON.parse(decodeUtf8(line.slice(METADATA_PREFIX.length))) as Partial<AutomationMetadata>;
    return {
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return emptyMetadata();
  }
}

export function writeAutomationMetadata(configToml: string, metadata: AutomationMetadata): string {
  const withoutMetadata = configToml
    .split(/\r?\n/)
    .filter((line) => !line.startsWith(METADATA_PREFIX))
    .join('\n')
    .trimEnd();
  return `${withoutMetadata}\n${METADATA_PREFIX}${encodeUtf8(JSON.stringify(metadata))}\n`;
}

function unquote(value: string | undefined): string {
  if (!value) return '';
  try { return JSON.parse(value) as string; } catch { return value.replace(/^"|"$/g, ''); }
}

export function readChannelDrafts(configToml: string): ChannelDraft[] {
  const blocks = configToml.split(/(?=\[\[connections\]\])/g).slice(1);
  return PLATFORMS.map((platform) => {
    const block = blocks.find((candidate) => new RegExp(`platform\\s*=\\s*"${platform}"`, 'i').test(candidate));
    const value = (key: string) => unquote(block?.match(new RegExp(`^${key}\\s*=\\s*("(?:[^"\\\\]|\\\\.)*")`, 'm'))?.[1]);
    return {
      platform,
      enabled: block ? /^enabled\s*=\s*true/m.test(block) : false,
      accountId: value('account_id'),
      endpoint: value('endpoint'),
      secretRef: value('secret_ref'),
    };
  });
}

export function readBotGlobals(configToml: string): {
  enabled: boolean;
  workspace: string;
  controlServiceUrl: string;
} {
  const value = (key: string) => unquote(configToml.match(new RegExp(`^${key}\\s*=\\s*("(?:[^"\\\\]|\\\\.)*")`, 'm'))?.[1]);
  return {
    enabled: /^enabled\s*=\s*true/m.test(configToml.split(/\[\[connections\]\]/, 1)[0] ?? ''),
    workspace: value('default_workspace'),
    controlServiceUrl: value('control_service_url'),
  };
}

function tomlString(value: string): string {
  return JSON.stringify(value);
}

export function writeBotConfig(
  current: string,
  enabled: boolean,
  workspace: string,
  controlServiceUrl: string,
  channels: ChannelDraft[],
): string {
  const metadata = readAutomationMetadata(current);
  const retained: string[] = [];
  let skippingConnection = false;
  for (const line of current.split(/\r?\n/)) {
    if (line.startsWith(METADATA_PREFIX)) continue;
    if (/^\[\[connections\]\]\s*$/.test(line)) {
      skippingConnection = true;
      continue;
    }
    if (skippingConnection && /^\[/.test(line)) skippingConnection = false;
    if (skippingConnection) continue;
    if (/^(enabled|default_workspace|control_service_url)\s*=/.test(line)) continue;
    retained.push(line);
  }
  const lines = [
    retained.join('\n').trim(),
    `enabled = ${enabled}`,
    workspace ? `default_workspace = ${tomlString(workspace)}` : '',
    controlServiceUrl ? `control_service_url = ${tomlString(controlServiceUrl)}` : '',
  ];
  channels.forEach((channel) => {
    lines.push('', '[[connections]]', `platform = ${tomlString(channel.platform)}`, `enabled = ${channel.enabled}`);
    if (channel.accountId) lines.push(`account_id = ${tomlString(channel.accountId)}`);
    if (channel.endpoint) lines.push(`endpoint = ${tomlString(channel.endpoint)}`);
    if (channel.secretRef) lines.push(`secret_ref = ${tomlString(channel.secretRef)}`);
  });
  return writeAutomationMetadata(`${lines.filter(Boolean).join('\n')}\n`, metadata);
}

export function nextRunFor(schedule: AutomationSchedule, from = new Date()): string | null {
  if (!schedule.enabled) return null;
  if (schedule.frequency === 'once') {
    const once = new Date(schedule.runAt);
    return once > from ? once.toISOString() : null;
  }
  const [hours, minutes] = schedule.runAt.split(':').map(Number);
  const next = new Date(from);
  next.setSeconds(0, 0);
  if (schedule.frequency === 'hourly') {
    next.setMinutes(Number.isFinite(minutes) ? minutes : 0);
    if (next <= from) next.setHours(next.getHours() + 1);
  } else {
    next.setHours(hours || 0, minutes || 0, 0, 0);
    if (schedule.frequency === 'weekly') {
      const delta = (schedule.weekday - next.getDay() + 7) % 7;
      next.setDate(next.getDate() + delta);
    }
    if (next <= from) next.setDate(next.getDate() + (schedule.frequency === 'weekly' ? 7 : 1));
  }
  return next.toISOString();
}
