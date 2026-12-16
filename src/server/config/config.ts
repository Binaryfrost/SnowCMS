import { type Config } from '../../config';

let cmsConfig: Config;

export function initConfig(config: Config) {
  cmsConfig = config;
}

export function getConfig(): Config {
  if (!cmsConfig) {
    throw new Error(
      'Config has not yet been initialized. ' +
      'You should call getConfig() in a hook or function call, not at the root of the file'
    );
  }
  return cmsConfig;
}
