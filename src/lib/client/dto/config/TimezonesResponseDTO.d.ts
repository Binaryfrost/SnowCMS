import DTO from '../DTO';
export default class TimezonesResponseDTO extends DTO {
  get timezones(): string[];

  constructor(timezones: string[]);

  static fromJSON(json: any): TimezonesResponseDTO;
  clone(): TimezonesResponseDTO;
  toJSON(): {
    timezones: string[]
  };
}
