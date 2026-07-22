import type { ResolvedTheme, ThemeStyle } from "./theme";

type ThemeTokenPack = Record<string, string>;

type ThemePalette = {
  accent: string;
  accentContrast: string;
  borderStrong: string;
  borderSubtle: string;
  canvas: string;
  focus: string;
  hover: string;
  muted: string;
  overlay: string;
  primary: string;
  raised: string;
  secondary: string;
  selected: string;
  sidebar: string;
  subtle: string;
};

function createPack(palette: ThemePalette): ThemeTokenPack {
  return {
    "--surface-canvas": palette.canvas,
    "--surface-sidebar": palette.sidebar,
    "--surface-raised": palette.raised,
    "--surface-overlay": palette.overlay,
    "--surface-hover": palette.hover,
    "--surface-selected": palette.selected,
    "--surface-subtle": palette.subtle,
    "--surface-base": palette.canvas,
    "--surface-muted": palette.subtle,
    "--text-primary": palette.primary,
    "--text-secondary": palette.secondary,
    "--text-muted": palette.muted,
    "--text-tertiary": palette.muted,
    "--border-subtle": palette.borderSubtle,
    "--border-strong": palette.borderStrong,
    "--focus-ring": palette.focus,
    "--accent": palette.accent,
    "--accent-primary": palette.accent,
    "--accent-contrast": palette.accentContrast,
    "--surface-app": palette.canvas,
    "--surface-panel": palette.sidebar,
  };
}

const DARK_PACKS: Record<ThemeStyle, ThemeTokenPack> = {
  graphite: createPack({
    accent: "#7aa2ff",
    accentContrast: "#0b0d10",
    borderStrong: "#46515f",
    borderSubtle: "#29313b",
    canvas: "#0b0d10",
    focus: "#7aa2ff",
    hover: "#20262e",
    muted: "#788492",
    overlay: "rgb(20 25 31 / 97%)",
    primary: "#f3f5f7",
    raised: "#171c22",
    secondary: "#a7b0ba",
    selected: "#293443",
    sidebar: "#11151a",
    subtle: "#13181e",
  }),
  aurora: createPack({
    accent: "#55d6a9",
    accentContrast: "#07110f",
    borderStrong: "#365c51",
    borderSubtle: "#203b34",
    canvas: "#07110f",
    focus: "#55d6a9",
    hover: "#173029",
    muted: "#6f9b8d",
    overlay: "rgb(13 26 23 / 97%)",
    primary: "#effdf8",
    raised: "#13231f",
    secondary: "#9fc9bb",
    selected: "#1d4036",
    sidebar: "#0d1a17",
    subtle: "#0f1f1b",
  }),
  slate: createPack({
    accent: "#78a9ff",
    accentContrast: "#0b1018",
    borderStrong: "#405573",
    borderSubtle: "#26364d",
    canvas: "#0b1018",
    focus: "#78a9ff",
    hover: "#1f2c40",
    muted: "#788aa4",
    overlay: "rgb(17 25 39 / 97%)",
    primary: "#f4f7fb",
    raised: "#182235",
    secondary: "#a9b7ca",
    selected: "#273a57",
    sidebar: "#111927",
    subtle: "#131d2d",
  }),
  carbon: createPack({
    accent: "#e6e6e6",
    accentContrast: "#080808",
    borderStrong: "#4a4a4a",
    borderSubtle: "#2b2b2b",
    canvas: "#080808",
    focus: "#f0f0f0",
    hover: "#242424",
    muted: "#808080",
    overlay: "rgb(16 16 16 / 98%)",
    primary: "#f7f7f7",
    raised: "#191919",
    secondary: "#aaaaaa",
    selected: "#303030",
    sidebar: "#101010",
    subtle: "#141414",
  }),
  amber: createPack({
    accent: "#f2aa4c",
    accentContrast: "#120d08",
    borderStrong: "#6a5034",
    borderSubtle: "#3d2e1f",
    canvas: "#120d08",
    focus: "#f2aa4c",
    hover: "#302317",
    muted: "#9d8467",
    overlay: "rgb(27 20 13 / 97%)",
    primary: "#fff7e8",
    raised: "#261c12",
    secondary: "#d0b895",
    selected: "#49321d",
    sidebar: "#1b140d",
    subtle: "#20170f",
  }),
};

const LIGHT_PACKS: Record<ThemeStyle, ThemeTokenPack> = {
  graphite: createPack({
    accent: "#356ad8",
    accentContrast: "#ffffff",
    borderStrong: "#bcc4ce",
    borderSubtle: "#dce1e7",
    canvas: "#f5f6f7",
    focus: "#356ad8",
    hover: "#e9edf1",
    muted: "#8a949f",
    overlay: "rgb(255 255 255 / 96%)",
    primary: "#16191d",
    raised: "#ffffff",
    secondary: "#5f6974",
    selected: "#dce5f4",
    sidebar: "#edf0f3",
    subtle: "#f0f2f4",
  }),
  aurora: createPack({
    accent: "#168a67",
    accentContrast: "#ffffff",
    borderStrong: "#9fc8b9",
    borderSubtle: "#d4e8e0",
    canvas: "#f1faf6",
    focus: "#168a67",
    hover: "#def1e9",
    muted: "#78988c",
    overlay: "rgb(255 255 255 / 96%)",
    primary: "#10251d",
    raised: "#ffffff",
    secondary: "#4e7164",
    selected: "#cce9de",
    sidebar: "#e3f4ec",
    subtle: "#eaf7f1",
  }),
  slate: createPack({
    accent: "#3d6fbe",
    accentContrast: "#ffffff",
    borderStrong: "#aebbd0",
    borderSubtle: "#d6deea",
    canvas: "#f2f5f9",
    focus: "#3d6fbe",
    hover: "#e2e8f1",
    muted: "#8190a4",
    overlay: "rgb(255 255 255 / 96%)",
    primary: "#172130",
    raised: "#ffffff",
    secondary: "#586a80",
    selected: "#d4dfef",
    sidebar: "#e5ebf3",
    subtle: "#ebf0f6",
  }),
  carbon: createPack({
    accent: "#222222",
    accentContrast: "#ffffff",
    borderStrong: "#bcbcbc",
    borderSubtle: "#dddddd",
    canvas: "#f4f4f4",
    focus: "#222222",
    hover: "#e5e5e5",
    muted: "#8b8b8b",
    overlay: "rgb(255 255 255 / 97%)",
    primary: "#151515",
    raised: "#ffffff",
    secondary: "#606060",
    selected: "#d8d8d8",
    sidebar: "#e8e8e8",
    subtle: "#eeeeee",
  }),
  amber: createPack({
    accent: "#b66a13",
    accentContrast: "#ffffff",
    borderStrong: "#cdb89d",
    borderSubtle: "#eadfce",
    canvas: "#fff8ef",
    focus: "#b66a13",
    hover: "#f5e8d7",
    muted: "#9b8269",
    overlay: "rgb(255 253 249 / 97%)",
    primary: "#2b1c0f",
    raised: "#fffdf9",
    secondary: "#7c6248",
    selected: "#f0dcc0",
    sidebar: "#f7ead8",
    subtle: "#fbf1e4",
  }),
};

export function applyThemePack(style: ThemeStyle, resolvedTheme: ResolvedTheme): void {
  const pack = resolvedTheme === "light" ? LIGHT_PACKS[style] : DARK_PACKS[style];
  const root = document.documentElement;
  for (const [token, value] of Object.entries(pack)) root.style.setProperty(token, value);
}
