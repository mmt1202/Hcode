import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { argument, releaseRoot, requireHttpsUrl, requireRegularFile, sha256 } from "./release-lib.mjs";

const channel = argument("--channel");
const previousManifestInput = argument("--previous-manifest");
const previousArtifactInput = argument("--previous-artifact");
const baseUrl = argument("--base-url", process.env.HCODE_UPDATE_BASE_URL);
if (!channel || !previousManifestInput || !previousArtifactInput || !baseUrl) {
  throw new Error("Usage: generate-rollback-plan.mjs --channel <channel> --previous-manifest <existing-manifest> --previous-artifact <existing-artifact> --base-url <https-url>");
}

const previousManifest = await requireRegularFile(previousManifestInput, "previous channel manifest");
const previousArtifact = await requireRegularFile(previousArtifactInput, "previous channel artifact");
const previousManifestText = await readFile(previousManifest, "utf8");
const referencedArtifact = /^path:\s*(.+)\s*$/m.exec(previousManifestText)?.[1];
if (!referencedArtifact || path.basename(referencedArtifact) !== path.basename(previousArtifact)) throw new Error("Previous manifest does not reference the retained previous artifact");

const plan = {
  schemaVersion: 1,
  channel,
  previousManifest: path.basename(previousManifest),
  previousManifestSha256: await sha256(previousManifest),
  previousArtifact: path.basename(previousArtifact),
  previousArtifactSha256: await sha256(previousArtifact),
  distributionBaseUrl: requireHttpsUrl(baseUrl, "update base URL"),
  actions: [
    "Obtain explicit release-owner approval; this plan is not approval.",
    "Stop new distribution before changing any channel pointer.",
    "Verify the retained previous artifact hash before changing a channel pointer.",
    "Publish the retained previous manifest only after release-owner approval.",
    "Run target-host startup, Runtime integrity, recovery checkpoint, and user-data compatibility checks after rollback.",
  ],
  boundaries: {
    performsDistribution: false,
    changesChannelPointer: false,
    provesUserDataCompatibility: false,
    provesTargetHostHealth: false,
  },
  generatedAt: new Date().toISOString(),
};
const outputDirectory = path.join(releaseRoot, "rollback-plans");
await mkdir(outputDirectory, { recursive: true });
const output = path.join(outputDirectory, `${channel}-rollback-plan.json`);
await writeFile(output, `${JSON.stringify(plan, null, 2)}\n`, "utf8");
console.log(`Generated rollback plan ${output}. No channel pointer or artifact was changed.`);
