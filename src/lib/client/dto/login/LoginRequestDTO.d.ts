import DTO from '../DTO';
export default class LoginRequestDTO extends DTO {
  get email(): string;
  set email(value: string);
  get password(): string;
  set password(value: string);

  constructor(email: string, password: string);

  static fromJSON(json: any): LoginRequestDTO;
  clone(): LoginRequestDTO;
  toJSON(): {
    email: string
    password: string
  };
}
