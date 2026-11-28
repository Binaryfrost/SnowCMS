export default class PasswordResetRequestDTO {
  get email(): string;
  set email(value: string);

  constructor(email: string);

  static fromJSON(json: any): PasswordResetRequestDTO;
  clone(): PasswordResetRequestDTO;
  toJSON(): {
    email: string
  };
}
