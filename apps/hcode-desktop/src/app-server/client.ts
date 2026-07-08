import { createJsonRpcClient } from "./jsonRpc";
import { appServerMethods } from "./methods";
import type { JsonRpcTransport } from "./transport";
import type { HcodeProviderConfigReadParams } from "../generated/app-server/v2/HcodeProviderConfigReadParams";
import type { HcodeProviderConfigReadResponse } from "../generated/app-server/v2/HcodeProviderConfigReadResponse";
import type { HcodeProviderConfigWriteParams } from "../generated/app-server/v2/HcodeProviderConfigWriteParams";
import type { HcodeProviderConfigWriteResponse } from "../generated/app-server/v2/HcodeProviderConfigWriteResponse";

export function createAppServerClient(transport: JsonRpcTransport) {
  const rpc = createJsonRpcClient(transport);

  return {
    readHcodeProviderConfig(params: HcodeProviderConfigReadParams) {
      return rpc.request<
        HcodeProviderConfigReadParams,
        HcodeProviderConfigReadResponse
      >(appServerMethods.hcodeProviderConfigRead, params);
    },
    writeHcodeProviderConfig(params: HcodeProviderConfigWriteParams) {
      return rpc.request<
        HcodeProviderConfigWriteParams,
        HcodeProviderConfigWriteResponse
      >(appServerMethods.hcodeProviderConfigWrite, params);
    },
  };
}
