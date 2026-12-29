import DTO from '../DTO';
export default class MediaFilterDTO extends DTO {
  get type(): 'allow' | 'block';
  set type(value: 'allow' | 'block');
  get mimeTypes(): string[];
  set mimeTypes(value: string[]);

  constructor(type: 'allow' | 'block', mimeTypes: string[]);

  static fromJSON(json: any): MediaFilterDTO;
  clone(): MediaFilterDTO;
  toJSON(): {
    type: 'allow' | 'block'
    mimeTypes: string[]
  };
}
