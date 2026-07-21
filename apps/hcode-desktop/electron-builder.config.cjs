const path = require("node:path");
const packageJson = require("./package.json");

const releaseSigning = process.env.HCODE_RELEASE_SIGNING === "true";
const base = packageJson.build;

module.exports = {
  ...base,
  appId: "dev.hcode.desktop",
  productName: "HCode",
  electronDist: async () => path.join(path.dirname(require.resolve("electron/package.json")), "dist"),
  directories: {
    ...base.directories,
    output: "release",
    buildResources: "packaging",
  },
  files: ["dist/**", "dist-electron/**", "package.json"],
  extraResources: [
    ...(base.extraResources ?? []),
    { from: "electron/release/NOTICE.md", to: "NOTICES/HCode-NOTICE.md" },
  ],
  win: {
    ...(base.win ?? {}),
    sign: releaseSigning ? undefined : false,
    target: ["nsis", "zip"],
    artifactName: "HCode-${version}-win-${arch}.${ext}",
  },
  nsis: {
    ...(base.nsis ?? {}),
    oneClick: false,
    perMachine: false,
    allowElevation: true,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    deleteAppDataOnUninstall: false,
    include: "packaging/installer.nsh",
    artifactName: "HCode-Setup-${version}-${arch}.${ext}",
  },
  mac: {
    ...(base.mac ?? {}),
    category: "public.app-category.developer-tools",
    target: ["dmg", "zip"],
    artifactName: "HCode-${version}-mac-${arch}.${ext}",
    hardenedRuntime: true,
    gatekeeperAssess: false,
    notarize: releaseSigning,
  },
  dmg: { sign: releaseSigning },
  linux: {
    ...(base.linux ?? {}),
    category: "Development",
    target: ["AppImage", "deb", "rpm"],
    artifactName: "HCode-${version}-linux-${arch}.${ext}",
    mimeTypes: ["application/x-hcode", "x-scheme-handler/hcode"],
    desktop: {
      entry: {
        Name: "HCode",
        Comment: "HCode desktop client for provider-key powered coding agents",
        MimeType: "application/x-hcode;x-scheme-handler/hcode;",
        StartupWMClass: "HCode",
      },
    },
  },
};
