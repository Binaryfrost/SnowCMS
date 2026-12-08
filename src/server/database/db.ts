import knex, { type Knex } from 'knex';
import init from './init';
import type DatabaseConfigProvider from '../modules/config/DatabaseConfigProvider';

let k: Knex;
export default async function initDb(config: DatabaseConfigProvider) {
  k = knex({
    client: 'mysql2',
    connection: {
      host: config.getHost(),
      port: config.getPort(),
      user: config.getUsername(),
      password: config.getPassword(),
      database: config.getDatabase(),
      enableKeepAlive: true
    }
  });

  await init(k);
}

export function db<T = any>() {
  return k as Knex<T>;
}
