import { createJsonRpcClient } from "./jsonRpc";
import { createWebSocketTransportWithRetry } from "./webSocketTransport";
import type { JsonRpcTransport } from "./transport";

type AdvancedRuntimeConnection = {
  rpc: ReturnType<typeof createJsonRpcClient>;
  transport: JsonRpcTransport;
};

let activeUrl: string | null = null;
let activeConnection: AdvancedRuntimeConnection | null = null;
let connectionPromise: Promise<AdvancedRuntimeConnection> | null = null;

async function connect(url: string): Promise<AdvancedRuntimeConnection> {
  if (activeConnection && activeUrl === url) return activeConnection;
  if (connectionPromise && activeUrl === url) return connectionPromise;

  activeConnection?.transport.close();
  activeConnection = null;
  activeUrl = url;

  connectionPromise = (async () => {
    const transport = await createWebSocketTransportWithRetry(url, {
      attempts: 20,
      delayMs: 250,
      onDisconnect() {
        if (activeUrl === url) {
          activeConnection = null;
          connectionPromise = null;
        }
      },
    });
    const rpc = createJsonRpcClient(transport);
    await rpc.request("initialize", {
      clientInfo: {
        name: "hcode_desktop_advanced_runtime",
        title: "HCode Desktop Advanced Runtime",
        version: "1",
      },
      capabilities: {
        experimentalApi: true,
        mcpServerOpenaiFormElicitation: true,
        optOutNotificationMethods: [],
        requestAttestation: false,
      },
    });
    rpc.notify("initialized");
    const connection = { rpc, transport };
    activeConnection = connection;
    connectionPromise = null;
    return connection;
  })().catch((error) => {
    connectionPromise = null;
    activeConnection = null;
    throw error;
  });

  return connectionPromise;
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
  activeConnection?.transport.close();
  activeConnection = null;
  connectionPromise = null;
  activeUrl = null;
}
