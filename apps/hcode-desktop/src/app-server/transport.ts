export type JsonRpcId = number;

export interface JsonRpcRequest<TParams> {
  jsonrpc: "2.0";
  id: JsonRpcId;
  method: string;
  params: TParams;
}

export interface JsonRpcSuccess<TResult> {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result: TResult;
}

export interface JsonRpcTransport {
  request<TParams, TResult>(method: string, params: TParams): Promise<TResult>;
  notify<TParams>(method: string, params?: TParams): void;
  respond<TResult>(id: JsonRpcId | string, result: TResult): void;
  subscribe(listener: (message: unknown) => void): () => void;
  close(): void;
}
