import type { ClientRequest } from '@generated/app-server/ClientRequest';
import type { ClientNotification } from '@generated/app-server/ClientNotification';
import type { ServerNotification } from '@generated/app-server/ServerNotification';
import type { ServerRequest } from '@generated/app-server/ServerRequest';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface ConnectionStatusDetails {
  status: ConnectionStatus;
  reason: string | null;
  closeCode: number | null;
}

type ExtractParams<U, M> = U extends { method: M; params: infer P } ? P : never;
type ExtractServerParams<U, M> = U extends { method: M; params: infer P } ? P : never;

type NotificationMethod = ServerNotification['method'];
type ServerRequestMethod = ServerRequest['method'];
type ClientMethod = ClientRequest['method'];

interface RpcError {
  code: number;
  message: string;
  data?: unknown;
}

type NotificationHandler = (params: unknown) => void;
type ServerRequestHandler = (
  params: unknown,
) => Promise<unknown> | unknown;

/**
 * Minimal JSON-RPC 2.0 client over WebSocket for the codex app-server
 * protocol. Strongly typed against the generated `ClientRequest` /
 * `ServerNotification` / `ServerRequest` unions so call sites get
 * autocomplete + compile-time checked params without hand-written
 * per-method wrappers for all ~100 methods.
 */
export class AppServerRuntimeClient {
  private ws: WebSocket | null = null;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (err: Error) => void }
  >();
  private notificationHandlers = new Map<string, Set<NotificationHandler>>();
  private serverRequestHandlers = new Map<string, ServerRequestHandler>();
  private statusListeners = new Set<(details: ConnectionStatusDetails) => void>();
  private status: ConnectionStatus = 'disconnected';
  private details: ConnectionStatusDetails = { status: 'disconnected', reason: null, closeCode: null };

  constructor(private readonly url: string) {}

  getStatus(): ConnectionStatus {
    return this.status;
  }

  getConnectionDetails(): ConnectionStatusDetails {
    return this.details;
  }

  onStatusChange(cb: (details: ConnectionStatusDetails) => void): () => void {
    this.statusListeners.add(cb);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  private setStatus(status: ConnectionStatus, reason: string | null = null, closeCode: number | null = null) {
    this.status = status;
    this.details = { status, reason, closeCode };
    this.statusListeners.forEach((cb) => cb(this.details));
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.setStatus('connecting');
      let settled = false;
      const ws = new WebSocket(this.url);
      this.ws = ws;
      ws.onopen = () => {
        this.setStatus('connected');
        settled = true;
        resolve();
      };
      ws.onerror = () => {
        const reason = `无法连接到 app-server: ${this.url}`;
        this.setStatus('error', reason);
        if (!settled) {
          settled = true;
          reject(new Error(reason));
        }
      };
      ws.onclose = (event) => {
        const reason = event.reason || `app-server 连接已关闭（代码 ${event.code}）`;
        this.setStatus('disconnected', reason, event.code);
        this.pending.forEach(({ reject: rejectPending }) =>
          rejectPending(new Error('app-server connection closed')),
        );
        this.pending.clear();
      };
      ws.onmessage = (event) => this.handleMessage(String(event.data));
    });
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
  }

  /**
   * Send a typed JSON-RPC request. `M` is narrowed from the literal method
   * string, so `params` must match that method's params type from the
   * generated `ClientRequest` union.
   */
  request<M extends ClientMethod>(
    method: M,
    params: ExtractParams<ClientRequest, M>,
  ): Promise<unknown> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('app-server 未连接'));
    }
    const id = this.nextId++;
    const message = { method, id, params };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws!.send(JSON.stringify(message));
    });
  }

  notify(method: ClientNotification['method']): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    this.ws.send(JSON.stringify({ method }));
  }

  /** Subscribe to a server notification method. Returns an unsubscribe fn. */
  onNotification<M extends NotificationMethod>(
    method: M,
    handler: (params: ExtractServerParams<ServerNotification, M>) => void,
  ): () => void {
    const set = this.notificationHandlers.get(method) ?? new Set();
    set.add(handler as NotificationHandler);
    this.notificationHandlers.set(method, set);
    return () => {
      set.delete(handler as NotificationHandler);
    };
  }

  /**
   * Register a handler that answers a server-initiated request (approvals,
   * elicitation, dynamic tool calls, etc). Only one handler per method; the
   * latest registration wins, mirroring how the Codex client UI mounts a
   * single owner per approval surface.
   */
  onServerRequest<M extends ServerRequestMethod>(
    method: M,
    handler: (
      params: ExtractServerParams<ServerRequest, M>,
    ) => Promise<unknown> | unknown,
  ): void {
    this.serverRequestHandlers.set(method, handler as ServerRequestHandler);
  }

  private handleMessage(raw: string): void {
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }

    // JSON-RPC response to a request we sent (has "id", no "method").
    if ('id' in message && !('method' in message)) {
      const id = message.id as number;
      const pending = this.pending.get(id);
      if (!pending) return;
      this.pending.delete(id);
      if ('error' in message) {
        const err = message.error as RpcError;
        pending.reject(new Error(`[${err.code}] ${err.message}`));
      } else {
        pending.resolve(message.result);
      }
      return;
    }

    const method = message.method as string | undefined;
    if (!method) return;

    // Server-initiated request: has both "method" and "id", expects a reply.
    if ('id' in message) {
      const id = message.id;
      const handler = this.serverRequestHandlers.get(method);
      if (!handler) {
        this.ws?.send(
          JSON.stringify({
            id,
            error: { code: -32601, message: `未处理的服务端请求: ${method}` },
          }),
        );
        return;
      }
      Promise.resolve(handler(message.params))
        .then((result) => {
          this.ws?.send(JSON.stringify({ id, result }));
        })
        .catch((err: Error) => {
          this.ws?.send(
            JSON.stringify({
              id,
              error: { code: -32000, message: err.message },
            }),
          );
        });
      return;
    }

    // Plain notification.
    const handlers = this.notificationHandlers.get(method);
    handlers?.forEach((handler) => handler(message.params));
  }
}
