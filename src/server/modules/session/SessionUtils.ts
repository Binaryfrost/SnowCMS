import type { Request } from 'express';

export interface AuthToken {
  type: 'cookie' | 'apikey'
  token: string
}

/**
 * Resolves the authentication token for a request. The Authorization header is
 * handled here; the session cookie value must be read by a cookie-aware caller
 * (see SessionService) and passed in.
 * @param req Express request
 * @param cookieToken The session cookie value, if one exists
 */
export function getAuthToken(req: Request, cookieToken?: string | null): AuthToken | null {
  const authorization = req.header('authorization');
  if (authorization) {
    const authHeaderParts = authorization.split(' ');
    if (authHeaderParts.length !== 2 || authHeaderParts[0] !== 'Bearer') {
      return null;
    }

    return {
      type: 'apikey',
      token: authHeaderParts[1]
    };
  }

  if (!cookieToken) return null;
  return {
    type: 'cookie',
    token: cookieToken
  };
}
