import type { Request, Response } from 'express';
import RequestPasswordResetResponseDTO from '@binaryfrost/snowcms-client/dto/login/RequestPasswordResetResponseDTO';
import PasswordResetTokenResponseDTO from '@binaryfrost/snowcms-client/dto/login/PasswordResetTokenResponseDTO';
import ResetPasswordResponseDTO from '@binaryfrost/snowcms-client/dto/login/ResetPasswordResponseDTO';
import LoginRequestDTO from '@binaryfrost/snowcms-client/dto/login/LoginRequestDTO';
import { PasswordResetRequestDTO, ResetPasswordRequestDTO } from '@binaryfrost/snowcms-client';
import BadRequestError from '../../../common/errors/base/BadRequestError';
import Controller from '../Controller';
import CsrfCookieService from '../cookie/CsrfCookieService';
import SessionCookieService from '../cookie/SessionCookieService';
import SsoCookieService from '../cookie/SsoCookieService';
import LoginService from './LoginService';
import PasswordResetService from './PasswordResetService';
import SessionService from '../session/SessionService';

export default class LoginController extends Controller {
  private loginService: LoginService;
  private passwordResetService: PasswordResetService;
  private sessionService: SessionService;
  private sessionCookieService: SessionCookieService;
  private ssoCookieService: SsoCookieService;
  private csrfCookieService: CsrfCookieService;

  constructor(
    loginService: LoginService,
    passwordResetService: PasswordResetService,
    sessionService: SessionService,
    sessionCookieService: SessionCookieService,
    ssoCookieService: SsoCookieService,
    csrfCookieService: CsrfCookieService
  ) {
    super();
    this.loginService = loginService;
    this.passwordResetService = passwordResetService;
    this.sessionService = sessionService;
    this.sessionCookieService = sessionCookieService;
    this.ssoCookieService = ssoCookieService;
    this.csrfCookieService = csrfCookieService;
  }

  async login(req: Request, res: Response) {
    const { email, password } = LoginRequestDTO.fromJSON(req.body);
    const token = await this.loginService.login(email, password);
    await this.setSessionCookies(res, token);
    res.status(200).end();
  }

  async getConfig(req: Request, res: Response) {
    const dto = this.loginService.getLoginConfig();
    res.json(dto.toJSON());
  }

  async logout(req: Request, res: Response) {
    const authToken = await this.sessionService.getAuthToken(req);
    const dto = await this.loginService.logout(authToken?.token);

    this.sessionCookieService.clear(res);
    this.csrfCookieService.clear(res);

    res.json(dto.toJSON());
  }

  async sso(req: Request, res: Response) {
    const { redirectUrl, ssoState } = await this.loginService.createSsoAuthorizationUrl();
    const cookie = await this.ssoCookieService.createCookie(JSON.stringify(ssoState));
    this.ssoCookieService.setCookie(res, cookie);

    res.redirect(redirectUrl);
  }

  async ssoCallback(req: Request, res: Response) {
    const cookie = await this.ssoCookieService.get(req);
    if (!cookie) {
      throw new BadRequestError('Invalid SSO cookie');
    }
    this.ssoCookieService.clear(res);

    const ssoState = JSON.parse(cookie);
    const token = await this.loginService.handleSsoCallback(req.originalUrl, ssoState);
    await this.setSessionCookies(res, token);

    res.redirect('/');
  }

  async validatePasswordResetToken(req: Request, res: Response) {
    if (!this.passwordResetService.isEnabled()) {
      throw new BadRequestError('Password resets are disabled');
    }

    const { token } = req.params;
    const actionToken = await this.passwordResetService.validateToken(token);
    res.json(new PasswordResetTokenResponseDTO('Password reset token valid', actionToken).toJSON());
  }

  async resetPassword(req: Request, res: Response) {
    if (!this.passwordResetService.isEnabled()) {
      throw new BadRequestError('Password resets are disabled');
    }

    const { token } = req.params;
    const { password } = ResetPasswordRequestDTO.fromJSON(req.body);
    await this.passwordResetService.resetPassword(token, password);

    res.json(new ResetPasswordResponseDTO('Password reset').toJSON());
  }

  async requestPasswordReset(req: Request, res: Response) {
    if (!this.passwordResetService.isEnabled()) {
      throw new BadRequestError('Password resets are disabled');
    }

    const { email } = PasswordResetRequestDTO.fromJSON(req.body);
    await this.passwordResetService.requestPasswordReset(
      email,
      req.ip || '',
      req.headers['user-agent'] || ''
    );

    res.json(new RequestPasswordResetResponseDTO('A password link has been sent to the email, if the account exists').toJSON());
  }

  private async setSessionCookies(res: Response, token: string) {
    const cookie = await this.sessionCookieService.createCookie(token);
    this.sessionCookieService.setCookie(res, cookie);

    const csrfCookie = await this.csrfCookieService.createCookie(token);
    this.csrfCookieService.setCookie(res, csrfCookie);
  }
}
