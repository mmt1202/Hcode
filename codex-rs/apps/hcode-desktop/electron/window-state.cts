/**
 * Adapted from AionUi's Apache-2.0 window-bounds persistence.
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { app, screen, type BrowserWindow, type Rectangle } from 'electron';
import { promises as fs } from 'fs';
import * as path from 'path';

const MIN_WIDTH = 800;
const MIN_HEIGHT = 600;
const SAVE_DELAY_MS = 300;

function statePath(): string {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function isVisible(bounds: Rectangle): boolean {
  return screen.getAllDisplays().some(({ workArea }) => {
    const right = bounds.x + bounds.width;
    const bottom = bounds.y + bounds.height;
    const workRight = workArea.x + workArea.width;
    const workBottom = workArea.y + workArea.height;
    return bounds.x < workRight && right > workArea.x && bounds.y < workBottom && bottom > workArea.y;
  });
}

export async function loadWindowBounds(): Promise<Partial<Rectangle>> {
  try {
    const parsed = JSON.parse(await fs.readFile(statePath(), 'utf8')) as Rectangle;
    if (parsed.width < MIN_WIDTH || parsed.height < MIN_HEIGHT || !isVisible(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
}

export function attachWindowState(window: BrowserWindow): void {
  let timer: NodeJS.Timeout | null = null;
  const persist = () => {
    if (window.isDestroyed() || window.isMaximized() || window.isMinimized() || window.isFullScreen()) return;
    const bounds = window.getNormalBounds();
    void fs.mkdir(path.dirname(statePath()), { recursive: true })
      .then(() => fs.writeFile(statePath(), JSON.stringify(bounds), 'utf8'))
      .catch((error: unknown) => console.error('[HCode] failed to persist window state', error));
  };
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(persist, SAVE_DELAY_MS);
  };
  window.on('resize', schedule);
  window.on('move', schedule);
  window.on('close', persist);
}

