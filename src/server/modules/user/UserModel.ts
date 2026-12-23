import { hash } from 'bcrypt';
import Model from '../Model';
import type { Role } from './UserRepository';

export default class UserModel extends Model {
  private id: string;
  private email: string;
  private passwordHash: string;
  private role: Role;
  private active: boolean;

  constructor(id: string, email: string, passwordHash: string, role: Role, active: boolean) {
    super();
    this.id = id;
    this.email = email;
    this.passwordHash = passwordHash;
    this.role = role;
    this.active = active;
  }

  getId(): string {
    return this.id;
  }

  getEmail(): string {
    return this.email;
  }

  getPasswordHash(): string {
    return this.passwordHash;
  }

  static async hashPassword(password: string): Promise<string> {
    return hash(password, 10);
  }

  getRole(): Role {
    return this.role;
  }

  isActive(): boolean {
    return this.active;
  }
}
