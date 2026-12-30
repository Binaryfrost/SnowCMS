import { compare } from 'bcrypt';
import type { Knex } from 'knex';
import UserDTO from '@binaryfrost/snowcms-client/dto/user/UserDTO';
import UserListDTO from '@binaryfrost/snowcms-client/dto/user/UserListDTO';
import CreateUserDTO from '@binaryfrost/snowcms-client/dto/user/CreateUserDTO';
import UpdateUserDTO from '@binaryfrost/snowcms-client/dto/user/UpdateUserDTO';
import InvalidCredentialsError from '../../../common/errors/InvalidCredentialsError';
import BadRequestError from '../../../common/errors/base/BadRequestError';
import NotFoundError from '../../../common/errors/base/NotFoundError';
import { ROLE_HIERARCHY } from '../../../common/users';
import Service from '../Service';
import UserCacheService from './UserCacheService';
import UserModel from './UserModel';
import UserRepository, { Role } from './UserRepository';
import ApiKeyService from './api-key/ApiKeyService';
import DatabaseTransactionService from '../common/DatabaseTransactionService';
import PaginatedQuery, { PaginatedQueryOpts } from '../../database/PaginatedQuery';

export default class UserService extends Service {
  private userRepo: UserRepository;
  private userCacheService: UserCacheService;
  private apiKeyService: ApiKeyService;
  private transactionService: DatabaseTransactionService;

  constructor(
    userRepo: UserRepository,
    userCacheService: UserCacheService,
    apiKeyService: ApiKeyService,
    transactionService: DatabaseTransactionService
  ) {
    super();
    this.userRepo = userRepo;
    this.userCacheService = userCacheService;
    this.apiKeyService = apiKeyService;
    this.transactionService = transactionService;
  }

  async getAllUsers(opts?: PaginatedQueryOpts): Promise<UserListDTO> {
    const query = await this.userRepo.getAllUsers(opts);
    return this.adaptUsers(opts?.page || 1, query);
  }

  async getUser(id: string): Promise<UserDTO | null> {
    const cached = await this.userCacheService.getCachedUser(id);
    if (cached) return cached;
    const user = await this.userRepo.getUserById(id);
    if (!user) return null;
    const serviceUser = this.adaptUser(user, await this.userRepo.getUserWebsites(user.getId()));
    await this.userCacheService.setCachedUser(serviceUser);
    return serviceUser;
  }

  async getUserByEmail(email: string): Promise<UserDTO | null> {
    const user = await this.userRepo.getUserByEmail(email);
    if (!user) return null;
    return this.adaptUser(user, await this.userRepo.getUserWebsites(user.getId()));
  }

  private adaptUser(user: UserModel, websites: string[]): UserDTO {
    if (!user) {
      throw new NotFoundError('User not found');
    }

    return new UserDTO(
      user.getId(),
      user.getEmail(),
      user.getRole(),
      user.isActive(),
      websites
    );
  }

  private async adaptUsers(
    page: number,
    paginatedClient: PaginatedQuery<UserModel>
  ): Promise<UserListDTO> {
    const { pages } = await paginatedClient.metadata();
    const users = await paginatedClient.getPage(page);
    const websites = await this.userRepo.getWebsitesForUsers(users.map((user) => user.getId()));

    return new UserListDTO(
      page,
      pages,
      users.map((user) => this.adaptUser(user, websites[user.getId()] || []))
    );
  }

  hasAccessToWebsite(user: UserDTO, websiteId: string): boolean {
    if (user.role === 'ADMIN') return true;
    return user.websites.includes(websiteId);
  }

  async getActiveUserIfExists(email: string): Promise<UserDTO | null> {
    const user = await this.getUserByEmail(email);
    if (!user || !user.active) return null;
    return user;
  }

  async getUserIfCredentialsCorrect(email: string, password: string): Promise<UserDTO> {
    const user = await this.userRepo.getUserByEmail(email);
    if (!user || !user.isActive()) {
      throw new InvalidCredentialsError();
    }

    if (!await compare(password, user.getPasswordHash())) {
      throw new InvalidCredentialsError();
    }

    return this.adaptUser(user, await this.userRepo.getUserWebsites(user.getId()));
  }

  async changeUserWebsites(userId: string, websites: string[]): Promise<void> {
    const userWebsites = await this.userRepo.getUserWebsites(userId);
    const websitesToAdd = websites.filter((website) => !userWebsites.includes(website));
    const websitesToRemove = userWebsites.filter((website) => !websites.includes(website));

    if (websitesToAdd.length > 0) {
      await this.userRepo.addUserWebsites(userId, websitesToAdd);
    }

    if (websitesToRemove.length > 0) {
      await this.userRepo.deleteUserWebsites(userId, websitesToRemove);
    }
  }

  async emailIsInUse(email: string, exceptUserId?: string): Promise<boolean> {
    const user = await this.userRepo.getUserByEmail(email);
    if (!user) return false;
    if (exceptUserId && user.getId() === exceptUserId) return false;
    return true;
  }

  async create(user: CreateUserDTO): Promise<string> {
    if (!user.email.includes('@')) {
      throw new BadRequestError('Invalid email');
    }

    if (!(user.role in ROLE_HIERARCHY)) {
      throw new BadRequestError('Invalid role');
    }

    if (await this.emailIsInUse(user.email)) {
      throw new BadRequestError('User with that email address already exists');
    }

    const model = new UserModel(
      UserModel.generateId(),
      user.email,
      await UserModel.hashPassword(user.password),
      user.role as Role,
      user.active
    );
    await this.transactionService.run(async (trx) => {
      const userRepo = this.userRepo.withTransaction(trx);
      await userRepo.create(model);

      if (user.websites.length > 0) {
        await userRepo.addUserWebsites(model.getId(), user.websites);
      }
    });

    return model.getId();
  }

  async update(id: string, user: UpdateUserDTO): Promise<void> {
    if (!user.email.includes('@')) {
      throw new BadRequestError('Invalid email');
    }

    if (!(user.role in ROLE_HIERARCHY)) {
      throw new BadRequestError('Invalid role');
    }

    if (await this.emailIsInUse(user.email, id)) {
      throw new BadRequestError('User with that email address already exists');
    }

    const model = new UserModel(
      id,
      user.email,
      // Usually password wouldn't be nullable, but there's special handling for updates
      user.password ? await UserModel.hashPassword(user.password) : null,
      user.role as Role,
      user.active
    );
    await this.userRepo.update(model);
    await this.changeUserWebsites(id, user.websites);
    await this.userCacheService.invalidateCachedUser(id);
  }

  async delete(id: string): Promise<void> {
    await this.transactionService.run((trx) => this.deleteInTransaction(trx, id));
    await this.userCacheService.invalidateCachedUser(id);
  }

  async deleteInTransaction(trx: Knex.Transaction, id: string): Promise<void> {
    await this.apiKeyService.deleteAllForUserInTransaction(trx, id);
    await this.userRepo.withTransaction(trx).delete(id);
  }

  async setPassword(id: string, password: string): Promise<void> {
    const user = await this.userRepo.getUserById(id);
    if (!user || !user.isActive()) throw new NotFoundError('User not found');

    const model = new UserModel(
      id,
      user.getEmail(),
      await UserModel.hashPassword(password),
      user.getRole(),
      true
    );
    await this.userRepo.updatePassword(id, model.getPasswordHash());
    await this.userCacheService.invalidateCachedUser(id);
  }

  async removeWebsiteAccess(websiteId: string): Promise<void> {
    await this.transactionService.run(
      (trx) => this.removeWebsiteAccessInTransaction(trx, websiteId)
    );
  }

  async removeWebsiteAccessInTransaction(
    trx: Knex.Transaction,
    websiteId: string
  ): Promise<void> {
    await this.userRepo.withTransaction(trx).removeWebsiteAccess(websiteId);
  }

  async getUserIdsForWebsiteInTransaction(
    trx: Knex.Transaction,
    websiteId: string
  ): Promise<string[]> {
    return this.userRepo.withTransaction(trx).getUserIdsForWebsite(websiteId);
  }
}
