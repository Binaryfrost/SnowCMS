import { Migration } from '.';
import { db } from '../db';

const migration: Migration = {
  async apply() {
    await db().schema.alterTable('websites', (table) => {
      table.text('hook').nullable().alter();
    });

    await db().schema.alterTable('apikeys', (table) => {
      table.text('key').nullable().alter();
    });
  },
  async rollback() {
    await db().schema.alterTable('websites', (table) => {
      table.string('hook').nullable().alter();
    });

    await db().schema.alterTable('apikeys', (table) => {
      table.string('key').nullable().alter();
    });
  }
};

export default migration;
