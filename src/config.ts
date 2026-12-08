import type { RedisClientOptions } from 'redis';
import type SMTPConnection from 'nodemailer/lib/smtp-connection';
import type { Plugin } from './common/plugins/plugins';
import type { Role } from './common/users';
import type { Input } from './common/InputRegistry';
import type { Hooks } from './server/plugins/hooks';
import type { Route } from './server/plugins/routes';
import type { UnsafeIp } from './server/ssrf';

export interface SsoConfig {
  clientId: string
  clientSecret: string
  issuer: string
  callbackUrl: string
  /**
   * If enabled, the login form will be disabled and all logins will be handled using SSO
   */
  forceSso?: boolean
  /**
   * If no account exists in SnowCMS with the user's email,
   * a new one will be created with this role.
   * If set to null, a new user will not be created.
   * @default USER
   */
  defaultRole?: Role | null
  /**
   * Text shown on the SSO login button.
   * @default 'Log in with SSO'
   */
  buttonText?: string
}

export interface MediaS3Config {
  endpoint: string
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  /**
   * The URL that media assets will be accessed through.
   * Ensure that this is publicly accessible without authorization.
   */
  publicUrl: string
}

export interface MediaConfig {
  /**
   * The maximum size for uploaded files
   * @default 52428800 (50MB)
   */
  maxSize?: number
  /**
   * The maximum storage per website
   * @default 5368709120 (5GB)
   */
  maxStorage?: number
  s3: MediaS3Config
}

export interface DatabaseConfig {
  host: string
  port?: number
  database: string
  username: string
  password: string
}

export interface SmtpConfig {
  from: string
  server: SMTPConnection.Options
}

export interface SecuritySsrfConfig {
  enabled: boolean,
  additional?: UnsafeIp[]
}

export interface SecurityConfig {
  ssrf?: SecuritySsrfConfig
}

export interface Config {
  /**
   * The port SnowCMS will run on.
   * In dev mode, a WebSocket server will be started on the next consecutive port.
   */
  port?: number
  /**
   * Secret used for signing HMACs and encrypting SSO cookie
   */
  secret: string
  instanceRootUrl: string,
  trustProxy?: any,
  sso?: SsoConfig
  media?: MediaConfig
  database: DatabaseConfig,
  redis: RedisClientOptions,
  smtp?: SmtpConfig,
  security?: SecurityConfig
}

/*
 * There's no way of preventing Webpack from including the whole config file
 * in the client bundle, so to prevent secrets from being leaked, plugins
 * are loaded in a completely separate config file. It's not an ideal
 * solution, but it works as long as one of the files doesn't import the other.
 */
export interface PluginConfig<T> {
  plugins: Plugin<T>[]
}

export const defineConfig = (config: Config): Config => config;

// To provide types in config file
export const defineInputPluginConfig = (config: PluginConfig<Input<any>>) => config;
export function defineInputPlugin<T = any, S = any>(plugin: Plugin<Input<T, S>>) {
  return plugin;
}

export const defineHookPluginConfig = (config: PluginConfig<Hooks>) => config;
export function defineHookPlugin(plugin: Plugin<Hooks>) {
  return plugin;
}

export const defineRoutePluginConfig = (config: PluginConfig<Route>) => config;
export function defineRoutePlugin(plugin: Plugin<Route>) {
  return plugin;
}
