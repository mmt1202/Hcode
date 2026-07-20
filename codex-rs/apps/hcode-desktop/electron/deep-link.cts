/**
 * Adapted from AionUi's Apache-2.0 deep-link implementation.
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export const HCODE_PROTOCOL = 'hcode';

export interface HcodeDeepLink {
  action: string;
  params: Record<string, string>;
}

const ALLOWED_ACTIONS: Record<string, ReadonlySet<string>> = {
  'project/open': new Set(['cwd']),
  'task/open': new Set(['id', 'threadId', 'cwd']),
  'settings/open': new Set(['page']),
  'automation/open': new Set(['id']),
};
const MAX_URL_LENGTH = 8_192;
const MAX_PARAM_LENGTH = 4_096;

function hasUnsafeCharacters(value: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(value);
}

export function parseHcodeDeepLink(value: string): HcodeDeepLink | null {
  try {
    if (value.length > MAX_URL_LENGTH || hasUnsafeCharacters(value)) return null;
    const url = new URL(value);
    if (url.protocol !== `${HCODE_PROTOCOL}:` || url.username || url.password || url.port || url.hash) return null;

    const host = url.hostname;
    const path = url.pathname.replace(/^\/+/, '');
    const action = path ? `${host}/${path}` : host;
    const allowedParams = ALLOWED_ACTIONS[action];
    if (!allowedParams) return null;

    const params: Record<string, string> = {};
    url.searchParams.forEach((entry, key) => {
      if (!allowedParams.has(key) || Object.hasOwn(params, key) || entry.length > MAX_PARAM_LENGTH || hasUnsafeCharacters(entry)) {
        throw new Error('unsafe deep-link parameter');
      }
      params[key] = entry;
    });
    if (action === 'project/open' && !params.cwd) return null;
    if (action === 'task/open' && !params.id && !params.threadId) return null;
    return { action, params };
  } catch {
    return null;
  }
}

export function findDeepLink(argv: string[]): string | null {
  for (const candidate of argv) {
    if (parseHcodeDeepLink(candidate)) return candidate;
  }
  return null;
}
