import type { JsonRpcTransport } from "./transport";

type PendingRequest = {
  reject: (reason: Error) => void;
  resolve: (value: unknown) => void;
};

type WireMessage =
  | { id: number | string; result: unknown }
  | { id: number | string; error: { message?: string; code?: number; data?: unknown } }
  | { id?: number | string; method?: string; params?: unknown };

const defaultDirectAppServerWebSocketUrl = "ws://127.0.0.1:4222";

export async function defaultAppServerWebSocketUrl() {
  const desktopUrl = await window.hcodeDesktop?.getAppServerWsUrl();
  if (desktopUrl) {
    return desktopUrl;
  }

  const configured = import.meta.env.VITE_HCODE_APP_SERVER_WS_URL as string | undefined;
  if (configured) {
    return configured;
  }

  return defaultDirectAppServerWebSocketUrl;
}

function delay(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function createWebSocketTransport(url: string, options: { onDisconnect?: (reason: string) => void } = {}): Promise<JsonRpcTransport> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const pending = new Map<number | string, PendingRequest>();
    const listeners = new Set<(message: unknown) => void>();
    let nextId = 1;
    let opened = false;

    function rejectPending(error: Error) {
      for (const request of pending.values()) {
        request.reject(error);
      }
      pending.clear();
    }

    socket.addEventListener("open", () => {
      opened = true;
      resolve({
        close() {
          socket.close();
        },
        notify(method, params) {
          const payload = params === undefined ? { method } : { method, params };
          socket.send(JSON.stringify(payload));
        },
        respond(id, result) {
          socket.send(JSON.stringify({ id, result }));
        },
        request<TParams, TResult>(method: string, params: TParams) {
          const id = nextId;
          nextId += 1;
          const payload = params === undefined ? { id, method } : { id, method, params };

          return new Promise<TResult>((requestResolve, requestReject) => {
            pending.set(id, {
              reject: requestReject,
              resolve(value) {
                requestResolve(value as TResult);
              },
            });
            socket.send(JSON.stringify(payload));
          });
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
      });
    });

    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as WireMessage;
      if ("id" in message && message.id !== undefined && "result" in message) {
        const request = pending.get(message.id);
        if (request) {
          pending.delete(message.id);
          request.resolve(message.result);
        }
        return;
      }

      if ("id" in message && message.id !== undefined && "error" in message) {
        const request = pending.get(message.id);
        if (request) {
          pending.delete(message.id);
          request.reject(new Error(message.error.message ?? `JSON-RPC error ${message.error.code ?? "unknown"}`));
        }
        return;
      }

      for (const listener of listeners) {
        listener(message);
      }
    });

    socket.addEventListener("error", () => {
      const error = new Error(`Unable to connect to app-server websocket at ${url}`);
      if (!opened) {
        reject(error);
      }
      rejectPending(error);
      if (opened) options.onDisconnect?.(error.message);
    });

    socket.addEventListener("close", () => {
      rejectPending(new Error("app-server websocket connection closed"));
      if (opened) options.onDisconnect?.("app-server websocket connection closed");
    });
  });
}

export async function createWebSocketTransportWithRetry(
  url: string,
  options: { attempts?: number; delayMs?: number; onDisconnect?: (reason: string) => void } = {},
) {
  const attempts = options.attempts ?? 100;
  const delayMs = options.delayMs ?? 300;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await createWebSocketTransport(url, { onDisconnect: options.onDisconnect });
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < attempts) {
        await delay(delayMs);
      }
    }
  }

  throw lastError ?? new Error(`Unable to connect to app-server websocket at ${url}`);
}
