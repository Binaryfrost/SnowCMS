import DTO from '../DTO';
export default class ResetPasswordRequestDTO extends DTO {
  get password(): string;
  set password(value: string);

  constructor(password: string);

  static fromJSON(json: any): ResetPasswordRequestDTO;
  clone(): ResetPasswordRequestDTO;
  toJSON(): {
    password: string
  };
}
