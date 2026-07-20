"use strict";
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
exports.prepareUpgradeRecovery = prepareUpgradeRecovery;
exports.completeUpgradeRecovery = completeUpgradeRecovery;
const electron_1 = require("electron");
const fs_1 = require("fs");
const path = __importStar(require("path"));
function locations() {
    const root = electron_1.app.getPath('userData');
    return {
        marker: path.join(root, 'upgrade-pending'),
        backup: path.join(path.dirname(root), `${path.basename(root)}.upgrade-backup`),
    };
}
async function removeRecoveryPath(candidate, logger) {
    const root = path.resolve(path.dirname(electron_1.app.getPath('userData')));
    const resolved = path.resolve(candidate);
    if (path.dirname(resolved) !== root) {
        logger.error('Refused to remove an upgrade recovery path outside the user-data parent', { candidate: resolved });
        return;
    }
    await fs_1.promises.rm(resolved, { recursive: true, force: true, maxRetries: 2 });
}
async function copyDirectory(source, destination) {
    await fs_1.promises.mkdir(destination, { recursive: true });
    for (const entry of await fs_1.promises.readdir(source, { withFileTypes: true })) {
        if (entry.name === 'upgrade-pending')
            continue;
        const sourcePath = path.join(source, entry.name);
        const destinationPath = path.join(destination, entry.name);
        if (entry.isDirectory())
            await copyDirectory(sourcePath, destinationPath);
        else if (entry.isFile())
            await fs_1.promises.copyFile(sourcePath, destinationPath);
    }
}
async function prepareUpgradeRecovery(logger) {
    const { marker, backup } = locations();
    try {
        const state = (await fs_1.promises.readFile(marker, 'utf8')).trim();
        if (state === 'launch-attempted') {
            logger.warn('Previous upgraded build did not complete startup; restoring user data snapshot');
            await copyDirectory(backup, electron_1.app.getPath('userData'));
            await fs_1.promises.rm(marker, { force: true });
            await removeRecoveryPath(backup, logger);
            return true;
        }
        if (state === 'installed') {
            await fs_1.promises.access(backup);
            await fs_1.promises.writeFile(marker, 'launch-attempted', { encoding: 'utf8', mode: 0o600 });
        }
        else {
            logger.warn('Discarding an invalid upgrade recovery marker', { state });
            await fs_1.promises.rm(marker, { force: true });
            await removeRecoveryPath(backup, logger);
        }
    }
    catch (error) {
        if (error.code !== 'ENOENT')
            logger.warn('Unable to prepare upgrade recovery', error);
    }
    return false;
}
async function completeUpgradeRecovery(logger) {
    const { marker, backup } = locations();
    try {
        const state = (await fs_1.promises.readFile(marker, 'utf8')).trim();
        if (state !== 'launch-attempted')
            return;
        await fs_1.promises.rm(marker, { force: true });
        await removeRecoveryPath(backup, logger);
        logger.info('Upgrade startup checkpoint completed');
    }
    catch (error) {
        if (error.code !== 'ENOENT')
            logger.warn('Unable to remove upgrade recovery snapshot', error);
    }
}
