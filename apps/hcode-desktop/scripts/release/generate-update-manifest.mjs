import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { argument, appRoot, releaseRoot, requireHttpsUrl, requireRegularFile, sha256, sha512 } from "./release-lib.mjs";

const artifactInput = argument("--artifact");
const platform = argument("--platform");
const channel = argument("--channel");
const baseUrl = argument("--base-url", process.env.HCODE_UPDATE_BASE_URL);
const signatureEvidenceInput = argument("--signature-evidence");
if (!artifactInput || !platform || !channel || !baseUrl || !signatureEvidenceInput) {
  throw new Error("Usage: generate-update-manifest.mjs --artifact <existing-artifact> --signature-evidence <verified-evidence.json> --platform <win32|darwin|linux> --channel <canary|beta|stable> --base-url <https-url>");
}

const channels = JSON.parse(await readFile(path.join(appRoot, "electron", "release", "channels.json"), "utf8"));
const channelConfig = channels.channels[channel];
if (!channelConfig) throw new Error(`Unknown release channel: ${channel}`);
const artifact = await requireRegularFile(artifactInput, "update artifact");
const signatureEvidencePath = await requireRegularFile(signatureEvidenceInput, "signature evidence");
const signatureEvidence = JSON.parse(await readFile(signatureEvidencePath, "utf8"));
if (signatureEvidence.status !== "verified" || signatureEvidence.platform !== platform || path.resolve(signatureEvidence.artifact) !== artifact) {
  throw new Error("Signature evidence does not verify this exact artifact and platform");
}
if (signatureEvidence.artifactSha256 !== await sha256(artifact)) throw new Error("Signature evidence artifact checksum does not match");

const packageJson = JSON.parse(await readFile(path.join(appRoot, "package.json"), "utf8"));
const updateUrl = requireHttpsUrl(baseUrl, "update base URL");
const details = await stat(artifact);
const name = path.basename(artifact);
const prefix = channelConfig.updateFilePrefix;
const suffix = platform === "win32" ? "" : `-${platform}`;
const outputName = `${prefix}${suffix}.yml`;
const digest = await sha512(artifact);
const content = [
  `# Distribution base URL (publish separately after approval): ${updateUrl}`,
  `version: ${packageJson.version}`,
  "files:",
  `  - url: ${name}`,
  `    sha512: ${digest}`,
  `    size: ${details.size}`,
  `path: ${name}`,
  `sha512: ${digest}`,
  `releaseDate: '${new Date().toISOString()}'`,
  `releaseNotes: 'Prepared for ${channel}; distribution approval required.'`,
  "",
].join("\n");
const outputDirectory = path.join(releaseRoot, "manifests", channel);
await mkdir(outputDirectory, { recursive: true });
const output = path.join(outputDirectory, outputName);
await writeFile(output, content, "utf8");
console.log(`Generated ${output} from an existing signed artifact. No upload or update installation was performed.`);
