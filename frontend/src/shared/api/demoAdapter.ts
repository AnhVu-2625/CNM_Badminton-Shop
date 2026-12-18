import type { AxiosAdapter } from "axios";
import { AxiosError } from "axios";
import type { DemoHandler } from "./demoTypes";
const modules = import.meta.glob<{ handler: DemoHandler }>(
  "../../modules/*/demo/handler.ts",
  { eager: true },
);
export const demoAdapter: AxiosAdapter = async (config) => {
  const url = new URL(config.url || "/", "http://demo.local"),
    body =
      typeof config.data === "string"
        ? JSON.parse(config.data || "{}")
        : config.data || {};
  const response = (data: unknown, status = 200) => ({
    data,
    status,
    statusText: status === 200 ? "OK" : "Demo mode",
    headers: {},
    config,
  });
  const fail = (message: string, status = 422): never => {
    throw new AxiosError(
      message,
      "ERR_DEMO",
      config,
      undefined,
      response({ message }, status),
    );
  };
  for (const key of Object.keys(modules).sort()) {
    const result = await modules[key].handler({
      path: url.pathname,
      method: config.method?.toLowerCase() || "get",
      params: url.searchParams,
      body,
      config,
      response,
      fail,
    });
    if (result) return result;
  }
  return fail("Chức năng chưa được nối trong bản dữ liệu mẫu.", 503);
};
