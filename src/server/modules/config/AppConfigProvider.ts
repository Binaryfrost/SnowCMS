import { RedisClientOptions } from 'redis';
import { Config } from '../../../config';
import ConfigProvider from './ConfigProvider';
import DatabaseConfigProvider from './DatabaseConfigProvider';
import MediaConfigProvider from './MediaConfigProvider';
import SsoConfigProvider from './SsoConfigProvider';
import SmtpConfigProvider from './SmtpConfigProvider';
import SecurityConfigProvider from './SecurityConfigProvider';

export default class AppConfigProvider extends ConfigProvider {
  private port: number;
  private secret: string;
  private trustProxy: any;
  private instanceUrl: string;
  private sso: SsoConfigProvider | null;
  private media: MediaConfigProvider | null;
  // TODO: Potentially remove database and redis from config provider
  private database: DatabaseConfigProvider;
  private redis: RedisClientOptions;
  private smtp: SmtpConfigProvider | null;
  private security: SecurityConfigProvider;
  // Build constants
  private IS_PRODUCTION = __SNOWCMS_IS_PRODUCTION__;
  private CLIENT_PUBLIC_PATH = __SNOWCMS_CLIENT_PUBLIC_PATH__;

  constructor(config: Config) {
    super();

    this.port = this.validator(config.port, 'port').integer().getValue() || 3080;
    this.secret = this.validator(config.secret, 'secret').required().string().getValue();
    this.trustProxy = config.trustProxy ?? false;
    this.instanceUrl = this.validator(config.instanceRootUrl, 'instanceRootUrl').required()
      .string().getValue();

    this.sso = config.sso ? new SsoConfigProvider(config.sso) : null;
    this.media = config.media ? new MediaConfigProvider(config.media) : null;
    this.database = new DatabaseConfigProvider(config.database);
    this.redis = config.redis;
    this.smtp = config.smtp ? new SmtpConfigProvider(config.smtp) : null;
    this.security = new SecurityConfigProvider(config.security);
  }

  getPort(): number {
    return this.port;
  }

  getSecret(): string {
    return this.secret;
  }

  getInstanceUrl(): string {
    return this.instanceUrl;
  }

  getTrustProxy(): any {
    return this.trustProxy;
  }

  getSso(): SsoConfigProvider | null {
    return this.sso;
  }

  getMedia(): MediaConfigProvider | null {
    return this.media;
  }

  getDatabase(): DatabaseConfigProvider {
    return this.database;
  }

  getRedis(): RedisClientOptions {
    return this.redis;
  }

  getSmtp(): SmtpConfigProvider | null {
    return this.smtp;
  }

  getSecurity(): SecurityConfigProvider {
    return this.security;
  }

  isProduction(): boolean {
    return this.IS_PRODUCTION;
  }

  getClientPublicPath(): string | undefined {
    return this.CLIENT_PUBLIC_PATH;
  }
}
