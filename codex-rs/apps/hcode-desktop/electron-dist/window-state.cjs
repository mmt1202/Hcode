"use strict";
/**
 * Adapted from AionUi's Apache-2.0 window-bounds persistence.
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadWindowBounds = loadWindowBounds;
exports.attachWindowState = attachWindowState;
const electron_1 = require("electron");
const fs_1 = require("fs");
const path = __importStar(require("path"));
const MIN_WIDTH = 800;
const MIN_HEIGHT = 600;
const SAVE_DELAY_MS = 300;
function statePath() {
    return path.join(electron_1.app.getPath('userData'), 'window-state.json');
}
function isVisible(bounds) {
    return electron_1.screen.getAllDisplays().some(({ workArea }) => {
        const right = bounds.x + bounds.width;
        const bottom = bounds.y + bounds.height;
        const workRight = workArea.x + workArea.width;
        const workBottom = workArea.y + workArea.height;
        return bounds.x < workRight && right > workArea.x && bounds.y < workBottom && bottom > workArea.y;
    });
}
async function loadWindowBounds() {
    try {
        const parsed = JSON.parse(await fs_1.promises.readFile(statePath(), 'utf8'));
        if (parsed.width < MIN_WIDTH || parsed.height < MIN_HEIGHT || !isVisible(parsed))
            return {};
        return parsed;
    }
    catch {
        return {};
    }
}
function attachWindowState(window) {
    let timer = null;
    const persist = () => {
        if (window.isDestroyed() || window.isMaximized() || window.isMinimized() || window.isFullScreen())
            return;
        const bounds = window.getNormalBounds();
        void fs_1.promises.mkdir(path.dirname(statePath()), { recursive: true })
            .then(() => fs_1.promises.writeFile(statePath(), JSON.stringify(bounds), 'utf8'))
            .catch((error) => console.error('[HCode] failed to persist window state', error));
    };
    const schedule = () => {
        if (timer)
            clearTimeout(timer);
        timer = setTimeout(persist, SAVE_DELAY_MS);
    };
    window.on('resize', schedule);
    window.on('move', schedule);
    window.on('close', persist);
}
