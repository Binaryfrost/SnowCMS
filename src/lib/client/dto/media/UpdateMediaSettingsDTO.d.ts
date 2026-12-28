import DTO from '../DTO';
import MediaFilterDTO from './MediaFilterDTO';
export default class UpdateMediaSettingsDTO extends DTO {
  get mediaFilter(): MediaFilterDTO | null;
  set mediaFilter(value: MediaFilterDTO | { type: 'allow' | 'block', mimeTypes: string[] } | null);

  constructor(mediaFilter?: MediaFilterDTO | { type: 'allow' | 'block', mimeTypes: string[] } | null);

  static fromJSON(json: any): UpdateMediaSettingsDTO;
  clone(): UpdateMediaSettingsDTO;
  toJSON(): {
    mediaFilter: {
      type: 'allow' | 'block'
      mimeTypes: string[]
    } | null
  };
}
