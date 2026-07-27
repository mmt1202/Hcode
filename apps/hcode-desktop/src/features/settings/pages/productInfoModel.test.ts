import { describe, expect, it } from "vitest";
import { filterProductInventory, inventorySummary, runtimeIntegrityLabel, type ProductComponentInventoryItem } from "./productInfoModel";

const items: ProductComponentInventoryItem[] = [
  { id: "plugin:one", kind: "plugin", name: "代码审查", version: "1.0.0", source: "official", status: "installed", licenseStatus: "missing" },
  { id: "app:one", kind: "app", name: "GitHub", version: "2.0.0", source: "plugin", status: "enabled", licenseStatus: "missing" },
  { id: "mcp:one", kind: "mcp", name: "filesystem", version: "unknown", source: "runtime", status: "ready", licenseStatus: "not-applicable" },
];

describe("product info model", () => {
  it("filters by kind and text", () => {
    expect(filterProductInventory(items, "代码", "all")).toEqual([items[0]]);
    expect(filterProductInventory(items, "", "app")).toEqual([items[1]]);
  });

  it("summarizes component categories and missing licenses", () => {
    expect(inventorySummary(items)).toEqual({ total: 3, plugins: 1, apps: 1, mcp: 1, missingLicenses: 2 });
  });

  it("reports runtime integrity states", () => {
    expect(runtimeIntegrityLabel(null, false).state).toBe("error");
    expect(runtimeIntegrityLabel(null, true).state).toBe("waiting");
    expect(runtimeIntegrityLabel(true, true).state).toBe("ready");
  });
});
