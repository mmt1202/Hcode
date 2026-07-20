export {};

declare global {
  interface Window {
    hcode?: {
      getWsUrl: () => Promise<string>;
      openMenu: (name: string) => Promise<void>;
      onMenuCommand: (listener: (command: string) => void) => () => void;
      onDeepLink: (listener: (payload: { action: string; params: Record<string, string> }) => void) => () => void;
      pickWorkspace: () => Promise<string | null>;
      pickAttachments: () => Promise<string[]>;
      window: {
        minimize: () => Promise<void>;
        toggleMaximize: () => Promise<boolean>;
        close: () => Promise<void>;
        isMaximized: () => Promise<boolean>;
      };
    };
  }
}
