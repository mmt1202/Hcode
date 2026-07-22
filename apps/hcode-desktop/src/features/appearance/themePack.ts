import type { ResolvedTheme, ThemeStyle } from "./theme";

type ThemeTokenPack = Record<string, string>;

const DARK_PACKS: Record<ThemeStyle, ThemeTokenPack> = {
  graphite: {
    "--surface-app": "#0b0d10",
    "--surface-panel": "#11151a",
    "--surface-raised": "#171c22",
    "--text-primary": "#f3f5f7",
    "--text-secondary": "#a7b0ba",
    "--accent-primary": "#7aa2ff",
  },
  aurora: {
    "--surface-app": "#07110f",
    "--surface-panel": "#0d1a17",
    "--surface-raised": "#13231f",
    "--text-primary": "#effdf8",
    "--text-secondary": "#9fc9bb",
    "--accent-primary": "#55d6a9",
  },
  slate: {
    "--surface-app": "#0b1018",
    "--surface-panel": "#111927",
    "--surface-raised": "#182235",
    "--text-primary": "#f4f7fb",
    "--text-secondary": "#a9b7ca",
    "--accent-primary": "#78a9ff",
  },
  carbon: {
    "--surface-app": "#080808",
    "--surface-panel": "#101010",
    "--surface-raised": "#191919",
    "--text-primary": "#f7f7f7",
    "--text-secondary": "#aaaaaa",
    "--accent-primary": "#e6e6e6",
  },
  amber: {
    "--surface-app": "#120d08",
    "--surface-panel": "#1b140d",
    "--surface-raised": "#261c12",
    "--text-primary": "#fff7e8",
    "--text-secondary": "#d0b895",
    "--accent-primary": "#f2aa4c",
  },
};

const LIGHT_PACKS: Record<ThemeStyle, ThemeTokenPack> = {
  graphite: {
    "--surface-app": "#f5f6f7",
    "--surface-panel": "#ffffff",
    "--surface-raised": "#edf0f3",
    "--text-primary": "#16191d",
    "--text-secondary": "#5f6974",
    "--accent-primary": "#356ad8",
  },
  aurora: {
    "--surface-app": "#f1faf6",
    "--surface-panel": "#ffffff",
    "--surface-raised": "#e3f4ec",
    "--text-primary": "#10251d",
    "--text-secondary": "#4e7164",
    "--accent-primary": "#168a67",
  },
  slate: {
    "--surface-app": "#f2f5f9",
    "--surface-panel": "#ffffff",
    "--surface-raised": "#e5ebf3",
    "--text-primary": "#172130",
    "--text-secondary": "#586a80",
    "--accent-primary": "#3d6fbe",
  },
  carbon: {
    "--surface-app": "#f4f4f4",
    "--surface-panel": "#ffffff",
    "--surface-raised": "#e8e8e8",
    "--text-primary": "#151515",
    "--text-secondary": "#606060",
    "--accent-primary": "#222222",
  },
  amber: {
    "--surface-app": "#fff8ef",
    "--surface-panel": "#fffdf9",
    "--surface-raised": "#f7ead8",
    "--text-primary": "#2b1c0f",
    "--text-secondary": "#7c6248",
    "--accent-primary": "#b66a13",
  },
};

export function applyThemePack(style: ThemeStyle, resolvedTheme: ResolvedTheme): void {
  const pack = resolvedTheme === "light" ? LIGHT_PACKS[style] : DARK_PACKS[style];
  const root = document.documentElement;
  for (const [token, value] of Object.entries(pack)) root.style.setProperty(token, value);
}
