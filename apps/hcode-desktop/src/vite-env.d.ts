/// <reference types="vite/client" />

interface HCodeDesktopBridge {
  getAppServerWsUrl: () => Promise<string>;
  getRuntimeInfo: () => Promise<{
    appServerManaged: boolean;
    appServerWsUrl: string;
    platform: string;
  }>;
}

interface Window {
  hcodeDesktop?: HCodeDesktopBridge;
}
