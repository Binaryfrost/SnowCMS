import { vi } from 'vitest';
import type { Request, Response } from 'express';
import type Model from '../../../src/server/modules/Model';
import type AppConfigProvider from '../../../src/server/modules/config/AppConfigProvider';
import type PaginatedQuery from '../../../src/server/database/PaginatedQuery';

export interface PageMock {
  metadata: ReturnType<typeof vi.fn>;
  getPage: ReturnType<typeof vi.fn>;
}

export function paged<T extends Model>(
  items: T[],
  pages = 1
): PageMock & PaginatedQuery<T> {
  return {
    metadata: vi.fn().mockResolvedValue({ pages }),
    getPage: vi.fn().mockResolvedValue(items)
  } as unknown as PageMock & PaginatedQuery<T>;
}

export function mockConfig(overrides: Record<string, any> = {}) {
  return {
    getPort: vi.fn().mockReturnValue(3080),
    getSecret: vi.fn().mockReturnValue('test-secret'),
    getInstanceUrl: vi.fn().mockReturnValue('http://localhost:3080'),
    getTrustProxy: vi.fn().mockReturnValue(false),
    getSso: vi.fn().mockReturnValue(null),
    getMedia: vi.fn().mockReturnValue(null),
    getDatabase: vi.fn().mockReturnValue({}),
    getRedis: vi.fn().mockReturnValue({}),
    getSmtp: vi.fn().mockReturnValue(null),
    getSecurity: vi.fn().mockReturnValue({}),
    isProduction: vi.fn().mockReturnValue(false),
    getClientPublicPath: vi.fn().mockReturnValue(null),
    ...overrides
  } as unknown as AppConfigProvider;
}

export function mockRequest(
  cookies: Record<string, string> = {},
  headers: Record<string, any> = {}
) {
  return {
    cookies,
    headers,
    header: vi.fn((name: string) => headers[name.toLowerCase()] || headers[name])
  } as unknown as Request;
}

export function mockResponse() {
  return {
    cookie: vi.fn(),
    clearCookie: vi.fn()
  } as unknown as Response & {
    cookie: ReturnType<typeof vi.fn>;
    clearCookie: ReturnType<typeof vi.fn>;
  };
}
