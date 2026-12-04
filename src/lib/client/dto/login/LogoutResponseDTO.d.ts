import DTO from '../DTO';
export default class LogoutResponseDTO extends DTO {
  get redirect(): string;

  constructor(redirect: string);

  static fromJSON(json: any): LogoutResponseDTO;
  clone(): LogoutResponseDTO;
  toJSON(): {
    redirect: string
  };
}
