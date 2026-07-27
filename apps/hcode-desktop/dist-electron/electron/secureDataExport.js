import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { redactExportPayload } from "../shared/exportRedaction.js";
const EXPORT_CHANNEL = "hcode:data:export";
function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function safeExportFilename(value) {
    const fallback = `hcode-export-${new Date().toISOString().slice(0, 10)}.json`;
    if (typeof value !== "string" || !value.trim())
        return fallback;
    const normalized = value.trim().slice(0, 180).replace(/[^a-zA-Z0-9._-]/g, "_");
    return normalized.toLocaleLowerCase().endsWith(".json") ? normalized : `${normalized}.json`;
}
function writeJsonAtomic(path, value) {
    mkdirSync(dirname(path), { recursive: true });
    const nonce = randomUUID();
    const temporary = `${path}.${nonce}.tmp`;
    const backup = `${path}.${nonce}.bak`;
    const hadExistingFile = existsSync(path);
    let backupCreated = false;
    let committed = false;
    try {
        writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        if (hadExistingFile) {
            renameSync(path, backup);
            backupCreated = true;
        }
        renameSync(temporary, path);
        committed = true;
    }
    catch (error) {
        rmSync(temporary, { force: true });
        if (backupCreated && !existsSync(path) && existsSync(backup)) {
            try {
                renameSync(backup, path);
                backupCreated = false;
            }
            catch {
                // Keep the backup on disk. Deleting it here would destroy the user's last
                // known-good export after both the commit and recovery steps failed.
            }
        }
        throw error;
    }
    finally {
        if (committed)
            rmSync(backup, { force: true });
    }
}
async function exportSecureDataBundle(input) {
    if (!isRecord(input) || !("payload" in input))
        throw new Error("数据导出请求格式无效");
    const parent = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null;
    const options = {
        defaultPath: join(app.getPath("documents"), safeExportFilename(input.filename)),
        filters: [{ name: "HCode JSON", extensions: ["json"] }],
        title: "导出 HCode 数据",
    };
    const result = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath)
        return { exported: false, reason: "cancelled" };
    const document = {
        formatVersion: 2,
        generatedAt: new Date().toISOString(),
        appVersion: app.getVersion(),
        privacy: "数据已由主进程共享脱敏器处理；敏感键、凭据文本、Bearer Token、URL 凭据与密钥格式不会写入文件。",
        data: redactExportPayload(input.payload),
    };
    writeJsonAtomic(result.filePath, document);
    return { exported: true, path: result.filePath };
}
let installed = false;
export function installSecureDataExportIpc() {
    if (installed)
        return;
    installed = true;
    // userConfiguration installs the compatibility handler first. Replace it here so
    // every call exposed by the preload bridge crosses the shared redaction boundary.
    ipcMain.removeHandler(EXPORT_CHANNEL);
    ipcMain.handle(EXPORT_CHANNEL, (_event, input) => exportSecureDataBundle(input));
}
