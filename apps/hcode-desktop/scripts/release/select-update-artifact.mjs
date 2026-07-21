import { readdir } from "node:fs/promises";
import path from "node:path";
import { argument, requiredArgument, requireRegularFile } from "./release-lib.mjs";

const platform = requiredArgument("--platform");
const arch = requiredArgument("--arch");
const releaseDirectory = argument("--release-dir", path.join(process.cwd(), "release"));
const entries = await readdir(releaseDirectory, { withFileTypes: true });
const patterns = {
  win32: new RegExp(`^HCode-Setup-.+-${arch}\\.exe$`, "i"),
  darwin: new RegExp(`^HCode-.+-mac-${arch}\\.zip$`, "i"),
  linux: new RegExp(`^HCode-.+-linux-${arch}\\.AppImage$`, "i"),
};
const pattern = patterns[platform];
if (!pattern) throw new Error(`Unsupported update platform: ${platform}`);
const matches = entries.filter((entry) => entry.isFile() && pattern.test(entry.name));
if (matches.length !== 1) throw new Error(`Expected exactly one ${platform}/${arch} update artifact in ${releaseDirectory}; found ${matches.length}: ${matches.map((entry) => entry.name).join(", ")}`);
const artifact = await requireRegularFile(path.join(releaseDirectory, matches[0].name), "selected update artifact");
console.log(artifact);
