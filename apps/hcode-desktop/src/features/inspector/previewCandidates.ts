export interface PreviewCandidate {
  label: string;
  url: string;
}

const MAX_PREVIEWS = 5;

function isLocalHost(hostname: string) {
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") return true;
  const octets = hostname.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return false;
  return octets[0] === 10
    || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
    || (octets[0] === 192 && octets[1] === 168);
}

export function findPreviewCandidates(output: string): PreviewCandidate[] {
  const candidates: PreviewCandidate[] = [];
  const seen = new Set<string>();
  for (const match of output.matchAll(/https?:\/\/[^\s<>'"`\])}]+/g)) {
    try {
      const parsed = new URL(match[0]);
      if (!isLocalHost(parsed.hostname) || seen.has(parsed.href)) continue;
      seen.add(parsed.href);
      candidates.push({ label: parsed.host, url: parsed.href });
      if (candidates.length === MAX_PREVIEWS) break;
    } catch {
      // Command output can contain partial URLs while a dev server is starting.
    }
  }
  return candidates;
}
