import { createClient } from 'redis';
import { getConfig } from '../config/config';
import Logger from '../../common/Logger';

const logger = new Logger('Redis');

export type RedisClientType = ReturnType<typeof createClient>;

let client: RedisClientType;
export default async function initRedis() {
  const config = getConfig();

  client = await createClient(config.redis)
    .on('error', (err) => logger.error(err))
    .connect();
}

export function redis() {
  return client;
}
