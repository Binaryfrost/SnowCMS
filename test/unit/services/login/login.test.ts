import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginService from '../../../../src/server/modules/login/LoginService';
import PasswordResetService from '../../../../src/server/modules/login/PasswordResetService';
import SsoService from '../../../../src/server/modules/sso/SsoService';
import { userDto } from '../../helpers/builders';
import { mockConfig } from '../../helpers/mocks';

const hoisted = vi.hoisted(() => ({
  renderEmailTemplate: vi.fn(),
  parseUserAgent: vi.fn(),
  discovery: vi.fn(),
  buildAuthorizationUrl: vi.fn(),
  randomPKCECodeVerifier: vi.fn(() => 'verifier'),
  randomState: vi.fn(() => 'state'),
  calculatePKCECodeChallenge: vi.fn(async () => 'challenge'),
  authorizationCodeGrant: vi.fn(),
  fetchUserInfo: vi.fn()
}));

vi.mock('../../../../src/server/email/templates/render', () => ({
  renderEmailTemplate: hoisted.renderEmailTemplate
}));
vi.mock('useragent', () => ({
  default: { parse: hoisted.parseUserAgent }
}));
vi.mock('openid-client', () => ({
  discovery: hoisted.discovery,
  buildAuthorizationUrl: hoisted.buildAuthorizationUrl,
  randomPKCECodeVerifier: hoisted.randomPKCECodeVerifier,
  randomState: hoisted.randomState,
  calculatePKCECodeChallenge: hoisted.calculatePKCECodeChallenge,
  authorizationCodeGrant: hoisted.authorizationCodeGrant,
  fetchUserInfo: hoisted.fetchUserInfo
}));

function setupLogin() {
  const userService = { getUserIfCredentialsCorrect: vi.fn() };
  const sessionService = {
    createSession: vi.fn().mockResolvedValue('session-token'),
    getSession: vi.fn(),
    deleteSession: vi.fn()
  };
  const ssoService = {
    isEnabled: vi.fn(() => true),
    isForced: vi.fn(() => false),
    getButtonText: vi.fn(() => 'SSO Login'),
    getEndSessionEndpoint: vi.fn(),
    createAuthorizationUrl: vi.fn(),
    handleCallback: vi.fn()
  };
  const emailService = { isEnabled: vi.fn(() => true) };
  const service = new LoginService(
    userService as any, sessionService as any, ssoService as any, emailService as any
  );
  return { service, userService, sessionService, ssoService, emailService };
}

describe('LoginService', () => {
  it('logs in valid credentials and rejects forced SSO or missing fields', async () => {
    const { service, userService, sessionService, ssoService } = setupLogin();
    userService.getUserIfCredentialsCorrect.mockResolvedValue(userDto({ id: 'u1' }));

    await expect(service.login('a@b.com', 'pass')).resolves.toBe('session-token');
    expect(userService.getUserIfCredentialsCorrect).toHaveBeenCalledWith('a@b.com', 'pass');
    expect(sessionService.createSession).toHaveBeenCalledWith('u1');

    ssoService.isForced.mockReturnValue(true);
    await expect(service.login('a@b.com', 'pass')).rejects.toThrow('Local accounts are disabled');
    ssoService.isForced.mockReturnValue(false);
    await expect(service.login('', 'pass')).rejects.toThrow('Email and password are required');
    await expect(service.login('a@b.com', '')).rejects.toThrow('Email and password are required');
  });

  it('returns login configuration for SSO and SMTP states', () => {
    const { service, ssoService, emailService } = setupLogin();
    expect(service.getLoginConfig().toJSON()).toEqual({
      sso: { enabled: true, forced: false, text: 'SSO Login' },
      smtp: true
    });

    ssoService.isEnabled.mockReturnValue(false);
    emailService.isEnabled.mockReturnValue(false);
    expect(service.getLoginConfig().toJSON()).toEqual({ sso: null, smtp: false });
  });

  it('handles local and SSO logout redirects', async () => {
    const { service, sessionService, ssoService } = setupLogin();
    await expect(service.logout()).resolves.toMatchObject({ redirect: '/login' });

    sessionService.getSession.mockResolvedValue(null);
    await expect(service.logout('token')).resolves.toMatchObject({ redirect: '/login' });

    sessionService.getSession.mockResolvedValue({ user: 'u1', sso: false });
    await expect(service.logout('token')).resolves.toMatchObject({ redirect: '/login' });
    expect(sessionService.deleteSession).toHaveBeenCalledWith('token');

    sessionService.getSession.mockResolvedValue({ user: 'u1', sso: true });
    ssoService.getEndSessionEndpoint.mockResolvedValue('https://idp/logout');
    await expect(service.logout('sso-token')).resolves.toMatchObject({
      redirect: 'https://idp/logout'
    });

    ssoService.getEndSessionEndpoint.mockResolvedValue(null);
    await expect(service.logout('sso-token')).resolves.toMatchObject({ redirect: '/login' });
  });

  it('delegates SSO auth URLs and callbacks to the SSO and session services', async () => {
    const { service, ssoService, sessionService } = setupLogin();
    ssoService.createAuthorizationUrl.mockResolvedValue({ redirectUrl: 'https://idp/auth', ssoState: { cv: 'v', s: 's' } });
    await expect(service.createSsoAuthorizationUrl()).resolves.toEqual({
      redirectUrl: 'https://idp/auth', ssoState: { cv: 'v', s: 's' }
    });

    ssoService.handleCallback.mockResolvedValue({ userId: 'u2', sso: true });
    await expect(service.handleSsoCallback('/callback?code=1', { cv: 'v', s: 's' }))
      .resolves.toBe('session-token');
    expect(sessionService.createSession).toHaveBeenCalledWith('u2', true);
  });
});

function setupPasswordReset() {
  const userService = {
    getActiveUserIfExists: vi.fn(),
    setPassword: vi.fn()
  };
  const redis = {
    getAndDeleteCache: vi.fn(),
    setCache: vi.fn().mockResolvedValue(undefined)
  };
  const email = {
    isEnabled: vi.fn(() => true),
    send: vi.fn().mockResolvedValue(undefined)
  };
  const sso = { isForced: vi.fn(() => false) };
  const session = { deleteAllSessionsFor: vi.fn() };
  const service = new PasswordResetService(
    userService as any,
    redis as any,
    email as any,
    mockConfig(),
    sso as any,
    session as any
  );
  return { service, userService, redis, email, sso, session };
}

describe('PasswordResetService', () => {
  beforeEach(() => {
    hoisted.renderEmailTemplate.mockResolvedValue({ text: 'Text body', html: '<p>Html</p>' });
    hoisted.parseUserAgent.mockReturnValue({ family: 'Chrome', os: { family: 'Linux' } });
  });

  it('checks SMTP and forced SSO enablement', () => {
    const { service, email, sso } = setupPasswordReset();
    expect(service.isEnabled()).toBe(true);
    email.isEnabled.mockReturnValue(false);
    expect(service.isEnabled()).toBe(false);
    email.isEnabled.mockReturnValue(true);
    sso.isForced.mockReturnValue(true);
    expect(service.isEnabled()).toBe(false);
  });

  it('exchanges request tokens for single-use action tokens', async () => {
    const { service, redis } = setupPasswordReset();
    redis.getAndDeleteCache.mockResolvedValueOnce(null);
    await expect(service.validateToken('expired')).rejects.toThrow('Password reset token expired');

    redis.getAndDeleteCache.mockResolvedValueOnce('user-1');
    const token = await service.validateToken('request-token');
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(redis.getAndDeleteCache).toHaveBeenLastCalledWith('password-reset:request:request-token');
    expect(redis.setCache).toHaveBeenCalledWith(
      `password-reset:action:${token}`, 'user-1', 300
    );
  });

  it('resets passwords using consumed action tokens and invalidates sessions', async () => {
    const { service, redis, userService, session } = setupPasswordReset();
    await expect(service.resetPassword('token', '')).rejects.toThrow('Password is required');

    redis.getAndDeleteCache.mockResolvedValueOnce(null);
    await expect(service.resetPassword('missing', 'NewPass')).rejects.toThrow('Password reset token expired');

    redis.getAndDeleteCache.mockResolvedValueOnce('user-1');
    await service.resetPassword('action-token', 'NewPass');
    expect(redis.getAndDeleteCache).toHaveBeenCalledWith('password-reset:action:action-token');
    expect(userService.setPassword).toHaveBeenCalledWith('user-1', 'NewPass');
    expect(session.deleteAllSessionsFor).toHaveBeenCalledWith('user-1');
  });

  it('sends reset emails with TTL-bound request tokens and normalized request data', async () => {
    const { service, userService, redis, email } = setupPasswordReset();
    await expect(service.requestPasswordReset('', '', '')).rejects.toThrow('Email is required');

    userService.getActiveUserIfExists.mockResolvedValue(null);
    await service.requestPasswordReset('none@example.com', '1.2.3.4', 'ua');
    expect(redis.setCache).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();

    userService.getActiveUserIfExists.mockResolvedValue(userDto({ id: 'user-1' }));
    await service.requestPasswordReset('user@example.com', '::ffff:1.2.3.4', 'short agent');

    const [key, value, ttl] = redis.setCache.mock.calls[0];
    expect(key).toMatch(/^password-reset:request:/);
    expect(value).toBe('user-1');
    expect(ttl).toBe(900);
    const token = key.replace('password-reset:request:', '');
    expect(hoisted.renderEmailTemplate).toHaveBeenCalledWith('password-reset', {
      email: 'user@example.com',
      instance_url: 'http://localhost:3080',
      ip_address: '1.2.3.4',
      browser: 'Chrome',
      os: 'Linux',
      reset_link: `http://localhost:3080/login/password-reset#${token}`
    });
    expect(email.send).toHaveBeenCalledWith({
      to: 'user@example.com',
      subject: 'SnowCMS Password Reset',
      html: '<p>Html</p>',
      text: 'Text body'
    });
  });

  it('falls back to Unknown browser info for oversized user-agent headers', async () => {
    const { service, userService } = setupPasswordReset();
    userService.getActiveUserIfExists.mockResolvedValue(userDto({ id: 'user-1' }));
    await service.requestPasswordReset('user@example.com', '1.2.3.4', 'x'.repeat(256));
    expect(hoisted.parseUserAgent).not.toHaveBeenCalled();
    expect(hoisted.renderEmailTemplate).toHaveBeenCalledWith('password-reset', expect.objectContaining({
      browser: 'Unknown',
      os: 'Unknown'
    }));
  });
});

function setupSso(configOverrides: Record<string, any> = {}, metadata: any = {}) {
  const config = {
    getIssuer: () => 'https://idp.example.com',
    getClientId: () => 'client',
    getClientSecret: () => 'secret',
    getCallbackUrl: () => 'https://cms.example.com/callback',
    isSsoForced: vi.fn(() => false),
    getButtonText: vi.fn(() => 'SSO'),
    getDefaultRole: vi.fn(() => 'USER'),
    ...configOverrides
  };
  const userService = {
    getUserByEmail: vi.fn(),
    create: vi.fn().mockResolvedValue('new-user')
  };
  const meta = {
    supportsPKCE: vi.fn(() => true),
    end_session_endpoint: 'https://idp.example.com/logout',
    ...metadata
  };
  const client = { serverMetadata: vi.fn(() => meta) };
  hoisted.discovery.mockResolvedValue(client);
  return {
    service: new SsoService(config as any, userService as any),
    config,
    userService,
    client,
    meta
  };
}

describe('SsoService', () => {
  beforeEach(() => {
    hoisted.discovery.mockReset();
    hoisted.buildAuthorizationUrl.mockReturnValue(new URL('https://idp.example.com/auth'));
    hoisted.authorizationCodeGrant.mockResolvedValue({
      access_token: 'access',
      claims: () => ({ sub: 'subject' })
    });
    hoisted.fetchUserInfo.mockResolvedValue({ email: 'sso@example.com' });
  });

  it('reports disabled state and defaults', async () => {
    const service = new SsoService(null, {} as any);
    expect(service.isEnabled()).toBe(false);
    expect(service.isForced()).toBe(false);
    expect(service.getButtonText()).toBe('Log in with SSO');
    await expect(service.createAuthorizationUrl()).rejects.toThrow('SSO is not enabled');
    await expect(service.handleCallback('/cb', { cv: 'v', s: 's' })).rejects.toThrow('SSO is not enabled');
    await expect(service.getEndSessionEndpoint()).rejects.toThrow('SSO is not enabled');
  });

  it('returns configured identity provider capabilities', () => {
    const { service } = setupSso({
      isSsoForced: () => true,
      getButtonText: () => 'Company SSO'
    });
    expect(service.isEnabled()).toBe(true);
    expect(service.isForced()).toBe(true);
    expect(service.getButtonText()).toBe('Company SSO');
  });

  it('creates PKCE authorization URLs and caches discovery', async () => {
    const { service } = setupSso();
    const first = await service.createAuthorizationUrl();
    const second = await service.createAuthorizationUrl();

    expect(first).toEqual({
      redirectUrl: 'https://idp.example.com/auth',
      ssoState: { cv: 'verifier', s: undefined }
    });
    expect(second.ssoState).toEqual({ cv: 'verifier', s: undefined });
    expect(hoisted.discovery).toHaveBeenCalledTimes(1);
    expect(hoisted.calculatePKCECodeChallenge).toHaveBeenCalledWith('verifier');
    expect(hoisted.buildAuthorizationUrl).toHaveBeenCalledWith(expect.anything(), {
      redirect_uri: 'https://cms.example.com/callback',
      scope: 'openid profile email',
      code_challenge: 'challenge',
      code_challenge_method: 'S256'
    });
  });

  it('includes random state when PKCE is unsupported', async () => {
    const { service } = setupSso({}, { supportsPKCE: () => false });
    const result = await service.createAuthorizationUrl();
    expect(result.ssoState).toEqual({ cv: 'verifier', s: 'state' });
    expect(hoisted.buildAuthorizationUrl).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ state: 'state' })
    );
  });

  it('handles callbacks for existing active users and removes empty state params', async () => {
    const { service, userService, client } = setupSso();
    userService.getUserByEmail.mockResolvedValue(userDto({ id: 'user-1', active: true }));

    const result = await service.handleCallback('/cb?code=abc', { cv: 'verifier', s: 'state' });

    expect(result).toEqual({ userId: 'user-1', sso: true });
    expect(hoisted.authorizationCodeGrant).toHaveBeenCalledWith(
      client,
      expect.any(URL),
      { pkceCodeVerifier: 'verifier', expectedState: 'state' }
    );
    const passedUrl = hoisted.authorizationCodeGrant.mock.calls[0][1] as URL;
    expect(passedUrl.searchParams.has('state')).toBe(false);
    expect(hoisted.fetchUserInfo).toHaveBeenCalledWith(client, 'access', 'subject');
  });

  it('creates SSO users with the configured default role or rejects when disabled', async () => {
    const { service, userService } = setupSso();
    userService.getUserByEmail.mockResolvedValue(null);
    await expect(service.handleCallback('/cb', { cv: 'v', s: 's' }))
      .resolves.toEqual({ userId: 'new-user', sso: true });
    expect(userService.create).toHaveBeenCalled();
    const created = userService.create.mock.calls[0][0];
    expect(created.email).toBe('sso@example.com');
    expect(created.role).toBe('USER');

    const { service: noCreate, userService: noCreateUsers } = setupSso({
      getDefaultRole: () => null
    });
    noCreateUsers.getUserByEmail.mockResolvedValue(null);
    await expect(noCreate.handleCallback('/cb', { cv: 'v', s: 's' }))
      .rejects.toThrow('That user does not exist');
  });

  it('rejects invalid SSO callback user claims', async () => {
    const { service, userService } = setupSso();
    userService.getUserByEmail.mockResolvedValue(userDto({ active: false }));
    await expect(service.handleCallback('/cb', { cv: 'v', s: 's' }))
      .rejects.toThrow('User is not active');

    hoisted.fetchUserInfo.mockResolvedValue({});
    await expect(service.handleCallback('/cb', { cv: 'v', s: 's' }))
      .rejects.toThrow('did not return the user\'s email');

    hoisted.fetchUserInfo.mockResolvedValue({ email: 'a@b.com', email_verified: false });
    await expect(service.handleCallback('/cb', { cv: 'v', s: 's' }))
      .rejects.toThrow('has not yet been verified');

    hoisted.fetchUserInfo.mockResolvedValue({ email: 'a@b.com', email_verified: true });
    userService.getUserByEmail.mockResolvedValue(userDto({ id: 'u1' }));
    await expect(service.handleCallback('/cb?state=keep', { cv: 'v', s: 's' }))
      .resolves.toEqual({ userId: 'u1', sso: true });
    const passedUrl = hoisted.authorizationCodeGrant.mock.calls.at(-1)[1] as URL;
    expect(passedUrl.searchParams.get('state')).toBe('keep');
  });

  it('returns the identity provider end-session endpoint', async () => {
    const { service } = setupSso();
    await expect(service.getEndSessionEndpoint()).resolves.toBe('https://idp.example.com/logout');
    const { service: empty } = setupSso({}, { end_session_endpoint: undefined });
    await expect(empty.getEndSessionEndpoint()).resolves.toBeNull();
  });
});
