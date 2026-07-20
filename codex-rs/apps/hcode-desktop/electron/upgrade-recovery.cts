import { app } from 'electron';
import { promises as fs } from 'fs';
import * as path from 'path';
import type { HcodeLogger } from './logger.cjs';

function locations(): { marker: string; backup: string } {
  const root = app.getPath('userData');
  return {
    marker: path.join(root, 'upgrade-pending'),
    backup: path.join(path.dirname(root), `${path.basename(root)}.upgrade-backup`),
  };
}

async function removeRecoveryPath(candidate: string, logger: HcodeLogger): Promise<void> {
  const root = path.resolve(path.dirname(app.getPath('userData')));
  const resolved = path.resolve(candidate);
  if (path.dirname(resolved) !== root) {
    logger.error('Refused to remove an upgrade recovery path outside the user-data parent', { candidate: resolved });
    return;
  }
  await fs.rm(resolved, { recursive: true, force: true, maxRetries: 2 });
}

async function copyDirectory(source: string, destination: string): Promise<void> {
  await fs.mkdir(destination, { recursive: true });
  for (const entry of await fs.readdir(source, { withFileTypes: true })) {
    if (entry.name === 'upgrade-pending') continue;
    const sourcePath = path.join(source, entry.name);
    const destinationPath = path.join(destination, entry.name);
    if (entry.isDirectory()) await copyDirectory(sourcePath, destinationPath);
    else if (entry.isFile()) await fs.copyFile(sourcePath, destinationPath);
  }
}

export async function prepareUpgradeRecovery(logger: HcodeLogger): Promise<boolean> {
  const { marker, backup } = locations();
  try {
    const state = (await fs.readFile(marker, 'utf8')).trim();
    if (state === 'launch-attempted') {
      logger.warn('Previous upgraded build did not complete startup; restoring user data snapshot');
      await copyDirectory(backup, app.getPath('userData'));
      await fs.rm(marker, { force: true });
      await removeRecoveryPath(backup, logger);
      return true;
    }
    if (state === 'installed') {
      await fs.access(backup);
      await fs.writeFile(marker, 'launch-attempted', { encoding: 'utf8', mode: 0o600 });
    } else {
      logger.warn('Discarding an invalid upgrade recovery marker', { state });
      await fs.rm(marker, { force: true });
      await removeRecoveryPath(backup, logger);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') logger.warn('Unable to prepare upgrade recovery', error);
  }
  return false;
}

export async function completeUpgradeRecovery(logger: HcodeLogger): Promise<void> {
  const { marker, backup } = locations();
  try {
    const state = (await fs.readFile(marker, 'utf8')).trim();
    if (state !== 'launch-attempted') return;
    await fs.rm(marker, { force: true });
    await removeRecoveryPath(backup, logger);
    logger.info('Upgrade startup checkpoint completed');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') logger.warn('Unable to remove upgrade recovery snapshot', error);
  }
}
