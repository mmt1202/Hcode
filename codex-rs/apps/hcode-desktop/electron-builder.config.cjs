const path = require('node:path');

const runtimeRoot = path.join(__dirname, 'build', 'runtime', 'current');
const architectures = ['x64', 'arm64'];
const releaseSigning = process.env.HCODE_RELEASE_SIGNING === 'true';

module.exports = {
  appId: 'com.hcode.desktop',
  productName: 'HCode',
  asar: true,
  directories: {
    output: 'release',
    buildResources: 'packaging',
  },
  files: [
    'dist/**/*',
    'electron-dist/**/*',
    'package.json',
  ],
  extraResources: [
    { from: runtimeRoot, to: 'runtime' },
    { from: 'public/hcode-mark.png', to: 'assets/hcode-tray.png' },
    { from: 'electron/release/NOTICE.md', to: 'NOTICES/HCode-NOTICE.md' },
  ],
  fileAssociations: [
    {
      ext: 'hcode',
      name: 'HCode Workspace Link',
      description: 'HCode workspace or task link',
      role: 'Editor',
      mimeType: 'application/x-hcode',
    },
  ],
  protocols: [
    { name: 'HCode Link', schemes: ['hcode'] },
  ],
  win: {
    sign: releaseSigning ? undefined : false,
    target: [
      { target: 'nsis', arch: architectures },
      { target: 'zip', arch: architectures },
    ],
    artifactName: 'HCode-${version}-win-${arch}.${ext}',
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowElevation: true,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    deleteAppDataOnUninstall: false,
    include: 'packaging/installer.nsh',
    artifactName: 'HCode-Setup-${version}-${arch}.${ext}',
  },
  mac: {
    category: 'public.app-category.developer-tools',
    target: [
      { target: 'dmg', arch: architectures },
      { target: 'zip', arch: architectures },
    ],
    artifactName: 'HCode-${version}-mac-${arch}.${ext}',
    hardenedRuntime: true,
    gatekeeperAssess: false,
    notarize: releaseSigning,
    entitlements: 'packaging/entitlements.mac.plist',
    entitlementsInherit: 'packaging/entitlements.mac.inherit.plist',
  },
  dmg: {
    sign: releaseSigning,
  },
  linux: {
    category: 'Development',
    target: [
      { target: 'AppImage', arch: architectures },
      { target: 'deb', arch: architectures },
      { target: 'rpm', arch: architectures },
    ],
    artifactName: 'HCode-${version}-linux-${arch}.${ext}',
    mimeTypes: ['application/x-hcode', 'x-scheme-handler/hcode'],
    desktop: {
      entry: {
        MimeType: 'application/x-hcode;x-scheme-handler/hcode;',
        StartupWMClass: 'HCode',
      },
    },
  },
};
