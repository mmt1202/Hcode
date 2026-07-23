export type ReasoningDisplayMode = "simple" | "advanced";

export type ReasoningPreferences = {
  mode: ReasoningDisplayMode;
};

export type ReasoningEffortChoice = {
  description: string;
  label: string;
  value: string;
};

const STORAGE_KEY = "hcode:reasoning-preferences";
const CHANGE_EVENT = "hcode:reasoning-preferences-changed";

const DEFAULT_PREFERENCES: ReasoningPreferences = {
  mode: "simple",
};

const EFFORT_ORDER = ["none", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

const EFFORT_COPY: Record<string, { label: string; description: string }> = {
  none: { label: "关闭", description: "不额外使用推理预算" },
  minimal: { label: "极低", description: "最快响应，适合直接问答" },
  low: { label: "低", description: "快速处理简单问题" },
  medium: { label: "中", description: "平衡速度与质量" },
  high: { label: "高", description: "深入分析复杂任务" },
  xhigh: { label: "极高", description: "最大化推理深度与细节" },
  max: { label: "最大", description: "使用模型提供的最高推理预算" },
};

export function readReasoningPreferences(): ReasoningPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_PREFERENCES };
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<ReasoningPreferences> | null;
    return normalizeReasoningPreferences(raw);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function writeReasoningPreferences(next: ReasoningPreferences): ReasoningPreferences {
  const normalized = normalizeReasoningPreferences(next);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: normalized }));
    document.documentElement.dataset.hcodeReasoningMode = normalized.mode;
  }
  return normalized;
}

export function onReasoningPreferencesChanged(listener: (preferences: ReasoningPreferences) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = (event: Event) => listener(normalizeReasoningPreferences((event as CustomEvent<ReasoningPreferences>).detail));
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export function normalizeReasoningPreferences(value: unknown): ReasoningPreferences {
  const candidate = value && typeof value === "object" && !Array.isArray(value)
    ? value as Partial<ReasoningPreferences>
    : {};
  return {
    mode: candidate.mode === "advanced" ? "advanced" : "simple",
  };
}

export function reasoningEffortLabel(value: string): string {
  return EFFORT_COPY[value]?.label ?? value;
}

export function reasoningEffortDescription(value: string): string {
  return EFFORT_COPY[value]?.description ?? "由当前模型定义的推理强度";
}

export function normalizeReasoningEfforts(values: readonly string[]): string[] {
  const unique = [...new Set(values.filter((value): value is string => typeof value === "string" && Boolean(value.trim())).map((value) => value.trim()))];
  return unique.sort((left, right) => {
    const leftIndex = EFFORT_ORDER.indexOf(left as (typeof EFFORT_ORDER)[number]);
    const rightIndex = EFFORT_ORDER.indexOf(right as (typeof EFFORT_ORDER)[number]);
    if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right);
    if (leftIndex === -1) return 1;
    if (rightIndex === -1) return -1;
    return leftIndex - rightIndex;
  });
}

export function reasoningEffortChoices(values: readonly string[], mode: ReasoningDisplayMode, current?: string | null): ReasoningEffortChoice[] {
  const supported = normalizeReasoningEfforts(values.length ? values : ["low", "medium", "high"]);
  const visible = mode === "advanced" ? supported : simpleReasoningEfforts(supported);
  const withCurrent = current && !visible.includes(current) && supported.includes(current)
    ? [...visible, current]
    : visible;
  return [...new Set(withCurrent)].map((value) => ({
    value,
    label: mode === "simple" ? simpleReasoningLabel(value, supported) : reasoningEffortLabel(value),
    description: reasoningEffortDescription(value),
  }));
}

function simpleReasoningEfforts(supported: readonly string[]): string[] {
  if (supported.length <= 3) return [...supported];
  const low = firstSupported(supported, ["low", "minimal", "none"]) ?? supported[0];
  const medium = firstSupported(supported, ["medium"]) ?? supported[Math.floor((supported.length - 1) / 2)];
  const high = firstSupported(supported, ["high", "xhigh", "max"]) ?? supported[supported.length - 1];
  return [...new Set([low, medium, high].filter((value): value is string => Boolean(value)))];
}

function simpleReasoningLabel(value: string, supported: readonly string[]): string {
  const visible = simpleReasoningEfforts(supported);
  const index = visible.indexOf(value);
  if (index === 0) return "低";
  if (index === visible.length - 1) return "高";
  if (index > 0) return "中";
  return reasoningEffortLabel(value);
}

function firstSupported(supported: readonly string[], candidates: readonly string[]): string | undefined {
  return candidates.find((candidate) => supported.includes(candidate));
}
