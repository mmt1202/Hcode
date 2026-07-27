export type ProductComponentKind = "plugin" | "app" | "mcp" | "runtime";

export type ProductComponentInventoryItem = {
  id: string;
  kind: ProductComponentKind;
  name: string;
  version: string;
  source: string;
  status: string;
  licenseStatus: "provided" | "missing" | "not-applicable";
};

export function filterProductInventory(items: ProductComponentInventoryItem[], query: string, kind: ProductComponentKind | "all") {
  const normalized = query.trim().toLocaleLowerCase();
  return items.filter((item) => {
    if (kind !== "all" && item.kind !== kind) return false;
    if (!normalized) return true;
    return [item.name, item.version, item.source, item.status, item.kind].join(" ").toLocaleLowerCase().includes(normalized);
  });
}

export function inventorySummary(items: ProductComponentInventoryItem[]) {
  return {
    total: items.length,
    plugins: items.filter((item) => item.kind === "plugin").length,
    apps: items.filter((item) => item.kind === "app").length,
    mcp: items.filter((item) => item.kind === "mcp").length,
    missingLicenses: items.filter((item) => item.licenseStatus === "missing").length,
  };
}

export function runtimeIntegrityLabel(valid: boolean | null, runtimeExists: boolean) {
  if (!runtimeExists) return { label: "Runtime 文件缺失", state: "error" as const };
  if (valid === null) return { label: "尚未校验", state: "waiting" as const };
  return valid
    ? { label: "完整性校验通过", state: "ready" as const }
    : { label: "完整性校验失败", state: "error" as const };
}
