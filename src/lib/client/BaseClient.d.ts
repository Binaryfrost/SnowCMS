export interface RequestOptions {
  query?: Record<string, unknown>;
  body?: unknown;
}

export default class BaseClient {
  constructor(url: string, apiKey: string);

  request<T>(method: string, path: string, opts?: RequestOptions): Promise<T>;
}
