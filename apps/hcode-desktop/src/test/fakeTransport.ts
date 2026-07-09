import type { JsonRpcTransport } from "../app-server/transport";

export function createFakeTransport(): JsonRpcTransport & {
  sent: Array<{ method: string; params: unknown }>;
  queueResponse(method: string, result: unknown): void;
} {
  const sent: Array<{ method: string; params: unknown }> = [];
  const responses = new Map<string, unknown[]>();

  return {
    sent,
    queueResponse(method, result) {
      responses.set(method, [...(responses.get(method) ?? []), result]);
    },
    async request<TParams, TResult>(method: string, params: TParams) {
      sent.push({ method, params });
      const next = responses.get(method)?.shift();
      if (next === undefined) {
        throw new Error(`No fake response queued for ${method}`);
      }
      return next as TResult;
    },
    notify(method, params) {
      sent.push({ method, params });
    },
    respond(id, result) {
      sent.push({ method: `response:${id}`, params: result });
    },
    subscribe() {
      return () => undefined;
    },
    close() {
      return undefined;
    },
  };
}
