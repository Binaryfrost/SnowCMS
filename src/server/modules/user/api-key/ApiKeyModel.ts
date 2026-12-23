import { secureRandom } from '../../../util';
import Model from '../../Model';
import { Role } from '../UserRepository';

export default class ApiKeyModel extends Model {
  private id: string;
  private key: string;
  private userId: string;
  private name: string;
  private role: Role;
  private active: boolean;

  constructor(id: string, key: string, userId: string, name: string, role: Role, active: boolean) {
    super();
    this.id = id;
    this.key = key;
    this.userId = userId;
    this.name = name;
    this.role = role;
    this.active = active;
  }

  getId(): string {
    return this.id;
  }

  getKey(): string {
    return this.key;
  }

  resetKey(): string {
    const key = ApiKeyModel.generateKey();
    this.key = key;
    return key;
  }

  static generateKey(): string {
    return secureRandom(32, 'base64url');
  }

  getUserId(): string {
    return this.userId;
  }

  getName(): string {
    return this.name;
  }

  setName(name: string): void {
    this.name = name;
  }

  getRole(): Role {
    return this.role;
  }

  setRole(role: Role): void {
    this.role = role;
  }

  isActive(): boolean {
    return this.active;
  }

  setActive(active: boolean): void {
    this.active = active;
  }
}
