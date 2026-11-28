export default class LogoutResponseDTO {
  get redirect(): string;

  constructor(redirect: string);

  static fromJSON(json: any): LogoutResponseDTO;
  clone(): LogoutResponseDTO;
  toJSON(): {
    redirect: string
  };
}
