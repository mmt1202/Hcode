import type { JsonRpcTransport } from "./transport";

export function createJsonRpcClient(transport: JsonRpcTransport) {
  return {
    request<TParams, TResult>(method: string, params: TParams) {
      return transport.request<TParams, TResult>(method, params);
    },
    notify<TParams>(method: string, params?: TParams) {
      transport.notify(method, params);
    },
    respond<TResult>(id: number | string, result: TResult) {
      transport.respond(id, result);
    },
    subscribe: transport.subscribe,
  };
}
