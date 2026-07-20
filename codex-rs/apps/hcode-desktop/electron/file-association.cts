import { promises as fs } from 'fs';
import * as path from 'path';
import { parseHcodeDeepLink, type HcodeDeepLink } from './deep-link.cjs';
import type { HcodeLogger } from './logger.cjs';

const MAX_LINK_FILE_BYTES = 64 * 1024;
const MAX_PATH_LENGTH = 32_767;

export function findHcodeFile(argv: string[]): string | null {
  const candidate = argv.find((entry) => (
    entry.length <= MAX_PATH_LENGTH
    && !entry.startsWith('-')
    && path.extname(entry).toLowerCase() === '.hcode'
  ));
  if (!candidate) return null;
  const absolute = path.resolve(candidate);
  return absolute.length <= MAX_PATH_LENGTH ? absolute : null;
}

function parseDocument(contents: string): HcodeDeepLink | null {
  const trimmed = contents.replace(/^\uFEFF/, '').trim();
  if (trimmed.startsWith('hcode://')) return parseHcodeDeepLink(trimmed);
  const document = JSON.parse(trimmed) as { version?: unknown; action?: unknown; params?: unknown };
  if (document.version !== 1 || typeof document.action !== 'string' || !document.params || typeof document.params !== 'object' || Array.isArray(document.params)) return null;
  if (document.action.length > 256 || /[\u0000-\u001f\u007f?#]/.test(document.action)) return null;
  const url = new URL(`hcode://${document.action}`);
  for (const [key, value] of Object.entries(document.params as Record<string, unknown>)) {
    if (typeof value !== 'string') return null;
    url.searchParams.set(key, value);
  }
  return parseHcodeDeepLink(url.toString());
}

export async function readHcodeFile(file: string, logger: HcodeLogger): Promise<HcodeDeepLink | null> {
  try {
    const absolute = path.resolve(file);
    if (path.extname(absolute).toLowerCase() !== '.hcode') return null;
    const stat = await fs.lstat(absolute);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX_LINK_FILE_BYTES) return null;
    const parsed = parseDocument(await fs.readFile(absolute, 'utf8'));
    if (!parsed) logger.warn('Rejected invalid .hcode document', { file: absolute });
    return parsed;
  } catch (error) {
    logger.warn('Unable to open .hcode document', { file, error });
    return null;
  }
}
