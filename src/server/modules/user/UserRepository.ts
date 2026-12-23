import type { Knex } from 'knex';
import PaginatedQuery, { type PaginatedQueryOpts } from '../../database/PaginatedQuery';
import UserModel from './UserModel';
import { ROLE_HIERARCHY } from '../../../common/users';
import Repository from '../Repository';
import NotFoundError from '../../../common/errors/base/NotFoundError';

export type Role = keyof typeof ROLE_HIERARCHY;
export interface UsersTable {
  id: string
  email: string
  password: string
  role: Role
  active: boolean
}
export interface UserWebsitesTable {
  userId: string
  websiteId: string
}

export default class UserRepository extends Repository {
  constructor(db: Knex) {
    super(db, 'users');
  }

  async getAllUsers(opts?: PaginatedQueryOpts): Promise<PaginatedQuery<UserModel>> {
    const query = this.db<UsersTable>(this.table)
      .select('id', 'email', 'password', 'role', 'active');

    return new PaginatedQuery<UserModel>(
      this.db,
      query,
      opts,
      (row) => new UserModel(row.id, row.email, row.password, row.role, Boolean(row.active))
    );
  }

  async getUserById(id: string): Promise<UserModel | null> {
    const query = await this.db<UsersTable>(this.table)
      .first('email', 'password', 'role', 'active')
      .where({
        id
      });

    if (!query) return null;
    const { email, password, role, active } = query;
    return new UserModel(id, email, password, role, Boolean(active));
  }

  async getUserByEmail(email: string): Promise<UserModel | null> {
    const query = await this.db<UsersTable>(this.table)
      .first('id', 'password', 'role', 'active')
      .where({
        email
      });

    if (!query) return null;
    const { id, password, role, active } = query;
    return new UserModel(id, email, password, role, Boolean(active));
  }

  async create(user: UserModel): Promise<void> {
    await this.db<UsersTable>(this.table)
      .insert({
        id: user.getId(),
        email: user.getEmail(),
        password: user.getPasswordHash(),
        role: user.getRole(),
        active: user.isActive()
      });
  }

  async update(user: UserModel): Promise<void> {
    if (!(await this.exists(user.getId()))) {
      throw new NotFoundError('User not found');
    }

    const updateData: Partial<UsersTable> = {
      email: user.getEmail(),
      role: user.getRole(),
      active: user.isActive()
    };

    const passwordHash = user.getPasswordHash();
    if (passwordHash) {
      updateData.password = passwordHash;
    }

    await this.db<UsersTable>(this.table)
      .update(updateData)
      .where({
        id: user.getId()
      });
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    if (!(await this.exists(id))) {
      throw new NotFoundError('User not found');
    }

    await this.db<UsersTable>(this.table)
      .update({
        password: passwordHash
      })
      .where({
        id,
        active: true
      });
  }

  async delete(id: string): Promise<void> {
    if (!(await this.exists(id))) {
      throw new NotFoundError('User not found');
    }

    await this.db<UserWebsitesTable>('user_websites')
      .where({
        userId: id
      })
      .delete();

    await this.db<UsersTable>(this.table)
      .where({
        id
      })
      .delete();
  }

  async getUserIdsForWebsite(websiteId: string): Promise<string[]> {
    const rows = await this.db<UserWebsitesTable>('user_websites')
      .select('userId')
      .where({
        websiteId
      });

    return rows.map((row) => row.userId);
  }

  async removeWebsiteAccess(websiteId: string): Promise<void> {
    await this.db<UserWebsitesTable>('user_websites')
      .where({
        websiteId
      })
      .delete();
  }

  async getWebsitesForUsers(ids: string[]): Promise<Record<string, string[]>> {
    if (ids.length === 0) return {};

    const rows = await this.db<UserWebsitesTable>('user_websites')
      .select('userId', 'websiteId')
      .whereIn('userId', ids);

    return rows.reduce((acc, row) => {
      if (!acc[row.userId]) acc[row.userId] = [];
      acc[row.userId].push(row.websiteId);
      return acc;
    }, {} as Record<string, string[]>);
  }

  async getUserWebsites(id: string): Promise<string[]> {
    if (!(await this.exists(id))) {
      throw new NotFoundError('User not found');
    }

    const query = await this.db<UserWebsitesTable>('user_websites')
      .select('websiteId')
      .where({
        userId: id
      });

    return query.map((q) => q.websiteId);
  }

  async deleteUserWebsites(id: string, websites: string[]): Promise<void> {
    if (!(await this.exists(id))) {
      throw new NotFoundError('User not found');
    }

    await this.db<UserWebsitesTable>('user_websites')
      .whereIn(
        ['userId', 'websiteId'],
        websites.map((website) => [id, website])
      )
      .delete();
  }

  async addUserWebsites(id: string, websites: string[]): Promise<void> {
    if (!(await this.exists(id))) {
      throw new NotFoundError('User not found');
    }

    await this.db<UserWebsitesTable>('user_websites')
      .insert(
        websites.map((website) => ({
          userId: id,
          websiteId: website
        }))
      );
  }
}
