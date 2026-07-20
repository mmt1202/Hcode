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
exports.findHcodeFile = findHcodeFile;
exports.readHcodeFile = readHcodeFile;
const fs_1 = require("fs");
const path = __importStar(require("path"));
const deep_link_cjs_1 = require("./deep-link.cjs");
const MAX_LINK_FILE_BYTES = 64 * 1024;
const MAX_PATH_LENGTH = 32_767;
function findHcodeFile(argv) {
    const candidate = argv.find((entry) => (entry.length <= MAX_PATH_LENGTH
        && !entry.startsWith('-')
        && path.extname(entry).toLowerCase() === '.hcode'));
    if (!candidate)
        return null;
    const absolute = path.resolve(candidate);
    return absolute.length <= MAX_PATH_LENGTH ? absolute : null;
}
function parseDocument(contents) {
    const trimmed = contents.replace(/^\uFEFF/, '').trim();
    if (trimmed.startsWith('hcode://'))
        return (0, deep_link_cjs_1.parseHcodeDeepLink)(trimmed);
    const document = JSON.parse(trimmed);
    if (document.version !== 1 || typeof document.action !== 'string' || !document.params || typeof document.params !== 'object' || Array.isArray(document.params))
        return null;
    if (document.action.length > 256 || /[\u0000-\u001f\u007f?#]/.test(document.action))
        return null;
    const url = new URL(`hcode://${document.action}`);
    for (const [key, value] of Object.entries(document.params)) {
        if (typeof value !== 'string')
            return null;
        url.searchParams.set(key, value);
    }
    return (0, deep_link_cjs_1.parseHcodeDeepLink)(url.toString());
}
async function readHcodeFile(file, logger) {
    try {
        const absolute = path.resolve(file);
        if (path.extname(absolute).toLowerCase() !== '.hcode')
            return null;
        const stat = await fs_1.promises.lstat(absolute);
        if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX_LINK_FILE_BYTES)
            return null;
        const parsed = parseDocument(await fs_1.promises.readFile(absolute, 'utf8'));
        if (!parsed)
            logger.warn('Rejected invalid .hcode document', { file: absolute });
        return parsed;
    }
    catch (error) {
        logger.warn('Unable to open .hcode document', { file, error });
        return null;
    }
}
