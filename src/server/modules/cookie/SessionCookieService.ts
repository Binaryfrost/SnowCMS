import type { Request, Response } from 'express';
import Cookie from './Cookie';
import CookieService from './CookieService';

/**
 * An encrypted session cookie.
 * By default, valid for 24 hours.
 */
export default class SessionCookieService extends CookieService {
  public static readonly COOKIE_NAME = 'snowcms_session';

  createCookie(value: string): Promise<Cookie> {
    return super.createCookie(SessionCookieService.COOKIE_NAME, value, {
      encrypt: true
    });
  }

  get(req: Request): Promise<string | null> {
    return super.getCookie(req, SessionCookieService.COOKIE_NAME);
  }

  clear(res: Response): void {
    super.clearCookie(res, SessionCookieService.COOKIE_NAME);
  }
}
