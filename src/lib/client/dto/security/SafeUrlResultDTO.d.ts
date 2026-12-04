import DTO from '../DTO';
export default class SafeUrlResultDTO extends DTO {
  readonly safe: boolean;
  readonly hostname: string | null;

  constructor(safe: boolean, hostname?: string | null);

  static fromJSON(json: any): SafeUrlResultDTO;
  clone(): SafeUrlResultDTO;
  toJSON(): {
    safe: boolean
    hostname: string | null
  };
}
