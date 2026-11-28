export default class ResetPasswordRequestDTO {
  get password(): string;
  set password(value: string);

  constructor(password: string);

  static fromJSON(json: any): ResetPasswordRequestDTO;
  clone(): ResetPasswordRequestDTO;
  toJSON(): {
    password: string
  };
}
