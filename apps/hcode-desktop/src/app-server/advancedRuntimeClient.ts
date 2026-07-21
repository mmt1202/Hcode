import { createJsonRpcClient } from "./jsonRpc";
import { createWebSocketTransportWithRetry } from "./webSocketTransport";
import type { JsonRpcTransport } from "./transport";

type AdvancedRuntimeConnection = {
  rpc: ReturnType<typeof createJsonRpcClient>;
  transport: JsonRpcTransport;
  unsubscribe: () => void;
};

let activeUrl: string | null = null;
let activeConnection: AdvancedRuntimeConnection | null = null;
let connectionPromise: Promise<AdvancedRuntimeConnection> | null = null;
let connectionGeneration = 0;

function dispose(connection: AdvancedRuntimeConnection | null) {
  if (!connection) return;
  connection.unsubscribe();
  connection.transport.close();
}

async function connect(url: string): Promise<AdvancedRuntimeConnection> {
  if (activeConnection && activeUrl === url) return activeConnection;
  if (connectionPromise && activeUrl === url) return connectionPromise;

  connectionGeneration += 1;
  const generation = connectionGeneration;
  dispose(activeConnection);
  activeConnection = null;
  connectionPromise = null;
  activeUrl = url;

  const pending = (async () => {
    const transport = await createWebSocketTransportWithRetry(url, {
      attempts: 20,
      delayMs: 250,
      onDisconnect() {
        if (connectionGeneration === generation && activeUrl === url) {
          activeConnection = null;
          connectionPromise = null;
        }
      },
    });
    const rpc = createJsonRpcClient(transport);
    const unsubscribe = rpc.subscribe((message) => {
      // This auxiliary connection never owns approvals or interactive tool requests.
      // Responding to them here would race the primary Runtime connection, so it only
      // observes notifications and ignores server-initiated requests.
      if (!message || typeof message !== "object" || !("method" in message) || "id" in message) return;
    });
    await rpc.request("initialize", {
      clientInfo: {
        name: "hcode_desktop_advanced_runtime",
        title: "HCode Desktop Advanced Runtime",
        version: "1",
      },
      capabilities: {
        experimentalApi: true,
        mcpServerOpenaiFormElicitation: false,
        optOutNotificationMethods: [],
        requestAttestation: false,
      },
    });
    rpc.notify("initialized", {});
    const connection = { rpc, transport, unsubscribe };
    if (connectionGeneration !== generation || activeUrl !== url) {
      dispose(connection);
      throw new Error("HCode Runtime 地址已切换，旧连接已取消");
    }
    activeConnection = connection;
    connectionPromise = null;
    return connection;
  })().catch((error) => {
    if (connectionGeneration === generation) {
      connectionPromise = null;
      activeConnection = null;
    }
    throw error;
  });

  connectionPromise = pending;
  return pending;
}

export async function requestAdvancedRuntime<TResult = unknown>(
  url: string,
  method: string,
  params: Record<string, unknown> = {},
): Promise<TResult> {
  if (!url || url === "resolving") throw new Error("HCode app-server 尚未连接");
  const connection = await connect(url);
  return connection.rpc.request<Record<string, unknown>, TResult>(method, params);
}

export function closeAdvancedRuntimeClient() {
  connectionGeneration += 1;
  dispose(activeConnection);
  activeConnection = null;
  connectionPromise = null;
  activeUrl = null;
}
