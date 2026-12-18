import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
export type DemoContext = {
  path: string;
  method: string;
  params: URLSearchParams;
  body: Record<string, any>;
  config: InternalAxiosRequestConfig;
  response: (data: unknown, status?: number) => AxiosResponse;
  fail: (message: string, status?: number) => never;
};
export type DemoHandler = (
  context: DemoContext,
) => Promise<AxiosResponse | undefined>;
