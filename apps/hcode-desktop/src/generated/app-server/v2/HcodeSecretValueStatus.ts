import type { HcodeSecretValueSource } from "./HcodeSecretValueSource";

export type HcodeSecretValueStatus = { namespace: string, key: string, secretRef: string, configured: boolean, source: HcodeSecretValueSource, };
